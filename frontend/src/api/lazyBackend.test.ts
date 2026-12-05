import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { lazyBackend } from './lazyBackend.ts'
import type { ApiClient, Backend, LiveConnection, LiveHandlers } from './types.ts'
import type { Hello } from '../types/index.ts'

const hello = { token: 'tok' } as unknown as Hello

function handlers(): LiveHandlers {
  return { onMessage: vi.fn(), onStatus: vi.fn(), onRejected: vi.fn() }
}

/** A backend whose requests answer with their arguments, and whose connections can be watched. */
function fake() {
  const connection: LiveConnection = { close: vi.fn(), wake: vi.fn() }
  const connect = vi.fn((_hello: Hello, _handlers: LiveHandlers) => connection)
  const api = { me: vi.fn(async () => 'me'), scan: vi.fn(async (request: unknown) => ({ scanned: request })) }
  const backend = { api: api as unknown as ApiClient, live: { connect } } satisfies Backend
  return { backend, connection, connect, api }
}

/** A load that finishes when told to. */
function gate<T>() {
  let open!: (value: T) => void
  let fail!: (reason: unknown) => void
  const promise = new Promise<T>((resolve, reject) => {
    open = resolve
    fail = reject
  })
  return { promise, open, fail }
}

describe('lazyBackend', () => {
  it('holds a request until the backend has loaded, then forwards it with its arguments', async () => {
    const { backend, api } = fake()
    const loading = gate<Backend>()
    const lazy = lazyBackend(() => loading.promise)

    const answer = lazy.api.scan({ code: 'booth' })
    expect(api.scan).not.toHaveBeenCalled()
    loading.open(backend)

    await expect(answer).resolves.toEqual({ scanned: { code: 'booth' } })
    expect(api.scan).toHaveBeenCalledWith({ code: 'booth' })
    await expect(lazy.api.me()).resolves.toBe('me')
  })

  it('tells the app once when the backend is there', async () => {
    const { backend } = fake()
    const onLoaded = vi.fn()
    const lazy = lazyBackend(async () => backend, onLoaded)
    await lazy.api.me()
    await lazy.api.me()
    expect(onLoaded).toHaveBeenCalledTimes(1)
    expect(onLoaded).toHaveBeenCalledWith(backend)
  })

  it('is not mistaken for a promise, so awaiting it does not hang', async () => {
    const lazy = lazyBackend(() => new Promise<Backend>(() => {}))
    await expect(Promise.resolve(lazy.api)).resolves.toBe(lazy.api)
  })

  it('fails a request, and closes a connection, when the backend cannot be loaded', async () => {
    const loading = gate<Backend>()
    const lazy = lazyBackend(() => loading.promise)
    const live = handlers()
    lazy.live.connect(hello, live)
    const answer = lazy.api.me()
    loading.fail(new Error('chunk lost'))

    await expect(answer).rejects.toThrow('chunk lost')
    await Promise.resolve()
    expect(live.onStatus).toHaveBeenLastCalledWith('closed')
  })

  describe('live connection', () => {
    it('says it is connecting at once and opens the real connection when the backend is there', async () => {
      const { backend, connect } = fake()
      const loading = gate<Backend>()
      const lazy = lazyBackend(() => loading.promise)
      const live = handlers()

      lazy.live.connect(hello, live)
      expect(live.onStatus).toHaveBeenCalledWith('connecting')
      expect(connect).not.toHaveBeenCalled()

      loading.open(backend)
      await lazy.api.me()
      expect(connect).toHaveBeenCalledWith(hello, live)
    })

    it('never opens a connection that was closed before the backend arrived', async () => {
      const { backend, connect } = fake()
      const loading = gate<Backend>()
      const lazy = lazyBackend(() => loading.promise)

      lazy.live.connect(hello, handlers()).close()
      loading.open(backend)
      await lazy.api.me()
      expect(connect).not.toHaveBeenCalled()
    })

    it('passes close and wake on once connected, and ignores a wake before that', async () => {
      const { backend, connection } = fake()
      const loading = gate<Backend>()
      const lazy = lazyBackend(() => loading.promise)
      const socket = lazy.live.connect(hello, handlers())

      socket.wake()
      expect(connection.wake).not.toHaveBeenCalled()

      loading.open(backend)
      await lazy.api.me()
      socket.wake()
      socket.close()
      expect(connection.wake).toHaveBeenCalledTimes(1)
      expect(connection.close).toHaveBeenCalledTimes(1)
    })
  })
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

const src = join(import.meta.dirname, '..')
const pathIn = (file: string) => relative(src, file).split(sep).join('/')

/**
 * The files of `src` that statically import from a path matching `from`:
 * `import { x } from '…'` or `export { x } from '…'`, but not `import type` or `export type`.
 */
function staticImporters(from: RegExp): string[] {
  return sourceFiles(src)
    .filter((file) =>
      [...readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)[^'"]*from\s+['"]([^'"]+)['"]/gm)].some((found) =>
        from.test(found[1]),
      ),
    )
    .map(pathIn)
}

/** Test mode but for its switch: it plays on the mock, and is only reached through `import()`. */
const inTestMode = (path: string) => path.startsWith('features/test/') && path !== 'features/test/testMode.ts'

/** The mock server is 7 kB of gzipped code that a real player never runs. One static import brings it back into the first download. */
describe('the mock server in the first download', () => {
  it('is imported by no app file except as a type or through a dynamic import()', () => {
    expect(staticImporters(/\/mock\//).filter((path) => !path.startsWith('api/mock/') && !inTestMode(path))).toEqual([])
  })

  it('does not come in through test mode: only its switch is imported statically from outside', () => {
    expect(staticImporters(/\/test\/(?!testMode\.ts$)/).filter((path) => !inTestMode(path))).toEqual([])
    expect(readFileSync(join(src, 'features/test/testMode.ts'), 'utf8')).not.toMatch(/^import /m)
  })
})
