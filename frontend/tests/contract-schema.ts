import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * Checks values against the generated TypeScript types at run time. Types are erased
 * when the code is compiled, so the checker reads `src/types/api.gen.ts` as text.
 * That file is generated from `backend/internal/model/*.go` and the Go tests fail
 * when the two drift, so reading it is the same as reading the Go types.
 *
 * What it knows about a value of an `export interface`: it has exactly the
 * declared keys, none of them `undefined`, and each one fits its declared type. A
 * `T | null` field must be `null` when absent, never missing. Enum unions accept
 * only their literals. `UnixMs` and `Millis` must be whole numbers.
 */

const repoRoot = new URL('../../', import.meta.url)

export function readRepoFile(path: string): string {
  return readFileSync(fileURLToPath(new URL(path, repoRoot)), 'utf8').replaceAll('\r\n', '\n')
}

interface Field {
  name: string
  type: string
}

const source = readRepoFile('frontend/src/types/api.gen.ts')
  .replaceAll('\r\n', '\n')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')

/** `export interface Name { field: type }`, with the fields in order. */
export const interfaces = new Map<string, Field[]>()
/** `export type Name = 'a' | 'b'` and `export type Name = string`. */
export const aliases = new Map<string, string>()

for (const match of source.matchAll(/export interface (\w+)(?:<[^>]*>)? \{\n([\s\S]*?)\n\}/g)) {
  const fields: Field[] = []
  for (const line of match[2].split('\n')) {
    const field = /^\s*'?([\w.]+)'?(\?)?:\s*(.+?)\s*$/.exec(line)
    if (!field) continue
    if (field[2]) throw new Error(`${match[1]}.${field[1]} is optional, but the contract has no optional fields`)
    fields.push({ name: field[1], type: field[3] })
  }
  interfaces.set(match[1], fields)
}
for (const match of source.matchAll(/^export type (\w+)(?:<[^>]*>)? = (.+)$/gm)) {
  aliases.set(match[1], match[2].trim())
}
// These two are generic or mapped and are checked by `checkMessage`.
aliases.delete('ServerMessage')

/** The allowed values of an enum: a union of string literals. */
export function enumValues(name: string): string[] {
  const type = aliases.get(name)
  if (!type) throw new Error(`${name} is not a type of the contract`)
  return [...type.matchAll(/'([^']*)'/g)].map((match) => match[1])
}

/** The payload type name of each server message, from `ServerPayloads`. */
export const payloadTypes = new Map(interfaces.get('ServerPayloads')!.map((field) => [field.name, field.type]))

/** Where a type was seen: lets a test prove that the journey covered it. */
export const seen = new Set<string>()

function splitUnion(type: string): string[] {
  return type.split('|').map((part) => part.trim())
}

function describe(value: unknown): string {
  return value === undefined ? 'undefined' : JSON.stringify(value)
}

function check(value: unknown, type: string, path: string, errors: string[]) {
  if (value === undefined) {
    errors.push(`${path} is undefined (expected ${type}): a field must be null, never left out`)
    return
  }
  const alternatives = splitUnion(type)
  if (value === null) {
    if (!alternatives.includes('null')) errors.push(`${path} is null but the type is ${type}`)
    return
  }
  // Try every alternative; the value passes when one has no complaint.
  const complaints: string[][] = []
  for (const alternative of alternatives) {
    const own: string[] = []
    checkOne(value, alternative, path, own)
    if (own.length === 0) return
    complaints.push(own)
  }
  errors.push(...(complaints.length === 1 ? complaints[0] : [`${path} = ${describe(value)} fits none of ${type}`]))
}

function checkOne(value: unknown, type: string, path: string, errors: string[]) {
  if (type === 'null') return void errors.push(`${path} should be null`)
  if (type === 'string' || type === 'boolean') {
    if (typeof value !== type) errors.push(`${path} = ${describe(value)} is not a ${type}`)
    return
  }
  if (type === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value)) errors.push(`${path} = ${describe(value)} is not a number`)
    return
  }
  const literal = /^'([^']*)'$/.exec(type)
  if (literal) {
    if (value !== literal[1]) errors.push(`${path} = ${describe(value)} is not '${literal[1]}'`)
    return
  }
  if (type.endsWith('[]')) {
    if (!Array.isArray(value)) return void errors.push(`${path} = ${describe(value)} is not a list`)
    value.forEach((item, index) => check(item, type.slice(0, -2), `${path}[${index}]`, errors))
    return
  }
  const record = /^Partial<Record<(\w+), (.+)>>$/.exec(type)
  if (record) {
    if (!isPlainObject(value)) return void errors.push(`${path} is not an object`)
    for (const [key, item] of Object.entries(value)) check(item, record[2], `${path}.${key}`, errors)
    return
  }
  if (type === 'Record<string, never>') {
    if (!isPlainObject(value) || Object.keys(value).length > 0) errors.push(`${path} = ${describe(value)} is not {}`)
    return
  }
  if (interfaces.has(type)) return checkInterface(value, type, path, errors)
  const alias = aliases.get(type)
  if (alias === undefined) return void errors.push(`${path}: the contract has no type ${type}`)
  if (type === 'UnixMs' || type === 'Millis') {
    if (!Number.isInteger(value)) errors.push(`${path} = ${describe(value)} is not a whole number of milliseconds`)
    return
  }
  check(value, alias, path, errors)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function checkInterface(value: unknown, name: string, path: string, errors: string[]) {
  const fields = interfaces.get(name)!
  if (!isPlainObject(value)) return void errors.push(`${path} = ${describe(value)} is not a ${name}`)
  seen.add(name)
  const declared = new Set(fields.map((field) => field.name))
  for (const key of Object.keys(value)) {
    if (!declared.has(key)) errors.push(`${path}.${key} is not a field of ${name}`)
  }
  for (const field of fields) {
    if (!(field.name in value)) errors.push(`${path}.${field.name} is missing (a ${name} never leaves a field out)`)
    else check(value[field.name], field.type, `${path}.${field.name}`, errors)
  }
}

/** Every complaint about `value` not being a `typeName` of the contract. Empty when it is. */
export function problems(value: unknown, typeName: string, path = typeName): string[] {
  const errors: string[] = []
  check(value, typeName, path, errors)
  return errors
}

/** Like `problems`, for a whole WebSocket message: an `Envelope` whose `data` follows its `type`. */
export function messageProblems(message: unknown): string[] {
  const errors: string[] = []
  if (!isPlainObject(message)) return ['message is not an object']
  const keys = Object.keys(message).sort().join(',')
  if (keys !== 'at,data,type') errors.push(`message has keys ${keys}, want at,data,type`)
  check(message.at, 'UnixMs', 'message.at', errors)
  const type = message.type
  const payload = typeof type === 'string' ? payloadTypes.get(type) : undefined
  if (payload === undefined) errors.push(`message.type = ${describe(type)} is not a server message`)
  else check(message.data, payload, `${String(type)}.data`, errors)
  return errors
}
