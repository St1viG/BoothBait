import { type ChildProcess, spawn } from 'node:child_process'
import { createWriteStream, mkdtempSync, rmSync, type WriteStream } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const ADMIN_PASSWORD = 'e2e-admin-password'
const QR_SECRET = 'e2e-qr-secret-of-sixteen-plus-characters'

const frontendDir = resolve(import.meta.dirname, '..')
const questionsDir = resolve(frontendDir, '../backend/data/questions')

/** A TCP port nobody listens on right now. */
async function freePort(): Promise<number> {
  return await new Promise((done, fail) => {
    const probe = createServer()
    probe.once('error', fail)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => done(port))
    })
  })
}

async function waitFor(url: string, what: string, child: ChildProcess, logs: () => string): Promise<void> {
  const until = Date.now() + 30_000
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`${what} exited with ${child.exitCode} before it was ready:\n${logs()}`)
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // Not listening yet.
    }
    await new Promise((later) => setTimeout(later, 100))
  }
  throw new Error(`${what} did not answer at ${url} within 30 s:\n${logs()}`)
}

async function stopProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return
  const exited = new Promise<void>((done) => child.once('exit', () => done()))
  child.kill()
  await Promise.race([exited, new Promise((later) => setTimeout(later, 5_000))])
  if (child.exitCode === null && child.signalCode === null) {
    child.kill('SIGKILL')
    await exited
  }
}

export interface StackOptions {
  /**
   * The online demo, split as it is deployed: the server with `GAME_MODE=online`, and the app built
   * with `VITE_GAME_MODE=online` and `VITE_API_URL` pointing straight at the server, with no proxy.
   * The browser then calls the API from another origin, so CORS and the WebSocket's origin check are
   * what lets it in.
   */
  online?: boolean
}

/** The real Go server with a database of its own, and a Vite dev server whose proxy points at it. */
export class Stack {
  /** What the browsers open, and what the server prints in its QR links. */
  readonly url: string
  readonly serverUrl: string
  readonly online: boolean
  private server: ChildProcess | null = null
  private vite: ChildProcess | null = null
  /** The folder of this stack: the database and the logs. */
  readonly dir: string
  private readonly serverLog: WriteStream
  private readonly viteLog: WriteStream
  private logTail = ''

  private readonly serverPort: number
  private readonly vitePort: number

  private constructor(serverPort: number, vitePort: number, dir: string, online: boolean) {
    this.online = online
    this.serverPort = serverPort
    this.vitePort = vitePort
    this.url = `http://127.0.0.1:${vitePort}`
    this.serverUrl = `http://127.0.0.1:${serverPort}`
    this.dir = dir
    this.serverLog = createWriteStream(join(dir, 'server.log'))
    this.viteLog = createWriteStream(join(dir, 'vite.log'))
  }

  /** Where the API answers: through the Vite proxy, or the server itself in the online demo. */
  get apiUrl(): string {
    return this.online ? this.serverUrl : this.url
  }

  static async start(options: StackOptions = {}): Promise<Stack> {
    const dir = mkdtempSync(join(tmpdir(), 'bb-real-'))
    const stack = new Stack(await freePort(), await freePort(), dir, options.online ?? false)
    try {
      await stack.startServer()
      await stack.startVite()
    } catch (failure) {
      await stack.dispose()
      throw failure
    }
    return stack
  }

  /** The last things the processes said, for a failed start or a test that wants to know. */
  logs(): string {
    return this.logTail.slice(-4_000)
  }

  private remember(chunk: Buffer, label: string): void {
    this.logTail += `[${label}] ${chunk.toString()}`
    if (this.logTail.length > 20_000) this.logTail = this.logTail.slice(-10_000)
  }

  /** Starts the server on the same database as before, if there was one. */
  async startServer(): Promise<void> {
    const binary = process.env.BB_REAL_SERVER_BIN
    if (!binary) throw new Error('BB_REAL_SERVER_BIN is not set: the global setup builds the server')
    const child = spawn(binary, [], {
      cwd: this.dir,
      env: {
        ...process.env,
        ADDR: `127.0.0.1:${this.serverPort}`,
        PUBLIC_URL: this.url,
        ADMIN_PASSWORD,
        QR_SECRET,
        DB_PATH: join(this.dir, 'game.db'),
        QUESTIONS_DIR: questionsDir,
        GAME_MODE: this.online ? 'online' : 'venue',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk: Buffer) => {
        this.serverLog.write(chunk)
        this.remember(chunk, 'server')
      })
    }
    this.server = child
    await waitFor(`${this.serverUrl}/health`, 'the Go server', child, () => this.logs())
  }

  /** Kills the server without a goodbye, as a crash or a cut cable would. */
  async stopServer(): Promise<void> {
    if (this.server) await stopProcess(this.server)
    this.server = null
  }

  private async startVite(): Promise<void> {
    const child = spawn(process.execPath, [join(frontendDir, 'node_modules/vite/bin/vite.js'), '--port', String(this.vitePort), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], {
      cwd: frontendDir,
      // Not VITE_MOCK: these tests are about the real server. Online, no proxy: the app calls the server itself.
      env: this.online
        ? { ...process.env, BACKEND_URL: '', VITE_MOCK: '', VITE_GAME_MODE: 'online', VITE_API_URL: this.serverUrl }
        : { ...process.env, BACKEND_URL: this.serverUrl, VITE_MOCK: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk: Buffer) => {
        this.viteLog.write(chunk)
        this.remember(chunk, 'vite')
      })
    }
    this.vite = child
    await waitFor(`${this.url}/`, 'Vite', child, () => this.logs())
    if (this.online) return
    // The proxy reaches the server.
    const health = await fetch(`${this.url}/health`)
    if (!health.ok) throw new Error(`the Vite proxy does not reach the server: ${health.status}`)
  }

  /** Stops both processes and removes the database. */
  async dispose(): Promise<void> {
    await Promise.all([this.vite ? stopProcess(this.vite) : null, this.server ? stopProcess(this.server) : null])
    this.vite = null
    this.server = null
    await Promise.all([new Promise((done) => this.serverLog.end(done)), new Promise((done) => this.viteLog.end(done))])
    rmSync(this.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}
