import type { AdminPOIList, Config, Game, PairingCodeResponse, PairResponse, POIRequest, QuestionPool, TabletSnapshot } from '../src/types/index.ts'
import { ADMIN_PASSWORD, type Stack } from './stack.ts'

/** What the tests do over HTTP, to set a game up or to look behind the screens. Always through the Vite proxy, as the apps do. */
async function call<T>(stack: Stack, method: string, path: string, options: { token?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`${stack.url}${path}`, {
    method,
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text}`)
  return (text ? JSON.parse(text) : null) as T
}

/** A settings change: only what a test needs short, the rest stays as the server has it. */
export interface ConfigPatch {
  rounds?: Partial<Config['rounds']>
  combat?: Partial<Config['combat']>
  scoring?: Partial<Config['scoring']>
}

export class Admin {
  private readonly stack: Stack
  private readonly token: string

  private constructor(stack: Stack, token: string) {
    this.stack = stack
    this.token = token
  }

  static async login(stack: Stack): Promise<Admin> {
    const { token } = await call<{ token: string }>(stack, 'POST', '/api/admin/login', { body: { password: ADMIN_PASSWORD } })
    return new Admin(stack, token)
  }

  config(): Promise<Config> {
    return call(this.stack, 'GET', '/api/admin/config', { token: this.token })
  }

  async patchConfig(patch: ConfigPatch): Promise<Config> {
    const current = await this.config()
    const next: Config = {
      ...current,
      rounds: { ...current.rounds, ...patch.rounds },
      combat: { ...current.combat, ...patch.combat },
      scoring: { ...current.scoring, ...patch.scoring },
    }
    return call(this.stack, 'PUT', '/api/admin/config', { token: this.token, body: next })
  }

  startGame(): Promise<Game> {
    return call(this.stack, 'POST', '/api/admin/game/start', { token: this.token })
  }

  pois(): Promise<AdminPOIList> {
    return call(this.stack, 'GET', '/api/admin/pois', { token: this.token })
  }

  putPoi(id: string, request: POIRequest): Promise<unknown> {
    return call(this.stack, 'PUT', `/api/admin/pois/${id}`, { token: this.token, body: request })
  }

  pairingCode(poiId: string): Promise<PairingCodeResponse> {
    return call(this.stack, 'POST', `/api/admin/pois/${poiId}/pairing-code`, { token: this.token })
  }

  pool(bossId: string): Promise<QuestionPool> {
    return call(this.stack, 'GET', `/api/admin/pools/${bossId}`, { token: this.token })
  }

  /** The booth link, to print: `<PUBLIC_URL>/scan?code=...`. */
  async boothUrl(): Promise<string> {
    const { pois } = await this.pois()
    const url = pois.find((poi) => poi.kind === 'booth')?.boothUrl
    if (!url) throw new Error('the booth has no link')
    return url
  }

  /** The right answer of every question of every boss, by prompt and code, to play a fight with. */
  async answerKey(): Promise<Map<string, string>> {
    const { bosses } = await this.pois()
    const key = new Map<string, string>()
    for (const boss of bosses) {
      const pool = await this.pool(boss.id)
      for (const question of pool.questions) key.set(questionKey(question.prompt, question.code), question.answer)
    }
    return key
  }
}

export const questionKey = (prompt: string, code: string | null): string => `${prompt}\n${code ?? ''}`

/** A tablet that has paired with a POI over the API, for reading the link its QR code holds. */
export class PairedTablet {
  private readonly stack: Stack
  readonly token: string
  readonly poiId: string

  private constructor(stack: Stack, token: string, poiId: string) {
    this.stack = stack
    this.token = token
    this.poiId = poiId
  }

  static async pair(stack: Stack, admin: Admin, poiId: string): Promise<PairedTablet> {
    const { pairingCode } = await admin.pairingCode(poiId)
    const { token, poi } = await call<PairResponse>(stack, 'POST', '/api/tablet/pair', { body: { pairingCode } })
    return new PairedTablet(stack, token, poi.id)
  }

  /** A tablet a browser has paired: its token is in the page's local storage. */
  static fromToken(stack: Stack, token: string, poiId: string): PairedTablet {
    if (!token) throw new Error('the tablet page holds no token')
    return new PairedTablet(stack, token, poiId)
  }

  snapshot(): Promise<TabletSnapshot> {
    return call(this.stack, 'GET', '/api/tablet', { token: this.token })
  }

  /** The link on the QR code right now, as a path a browser on the stack can open. */
  async scanPath(): Promise<string> {
    const { qr } = await this.snapshot()
    if (!qr) throw new Error('the tablet shows no QR code')
    const link = new URL(qr.url)
    return `${link.pathname}${link.search}`
  }
}
