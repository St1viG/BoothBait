import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const publicDir = fileURLToPath(new URL('../../public/', import.meta.url))
export const uiDir = fileURLToPath(new URL('../../src/assets/ui/', import.meta.url))

export const readText = (path: string) => readFileSync(path, 'utf8')

/** Files under `dir` with the given extension, as sorted paths relative to it. */
export function listFiles(dir: string, extension: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort()
}
