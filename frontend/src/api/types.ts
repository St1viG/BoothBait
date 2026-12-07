import type {
  AdminPOI,
  AdminPOIList,
  AnswerRequest,
  AnswerResult,
  Config,
  DisplaySnapshot,
  EmailRequest,
  FightResult,
  GoogleRequest,
  Game,
  Hello,
  LoginRequest,
  LoginResponse,
  PairRequest,
  PairResponse,
  PairingCodeResponse,
  PlayerSnapshot,
  PoolList,
  POIRequest,
  PoolSummary,
  PrizeList,
  Profile,
  QuestionPool,
  RegisterRequest,
  RegisterResponse,
  ScanRequest,
  ScanResult,
  ServerMessage,
  Stats,
  TabletSnapshot,
  WipeRequest,
} from '../types/index.ts'

/** Endpoints a player's phone uses. */
export interface PlayerApi {
  register(request: RegisterRequest): Promise<RegisterResponse>
  /** The token is optional: without one the player counts as unregistered. */
  scan(request: ScanRequest): Promise<ScanResult>
  me(): Promise<PlayerSnapshot>
  setEmail(request: EmailRequest): Promise<Profile>
  answer(roundId: string, request: AnswerRequest): Promise<AnswerResult>
  leave(roundId: string): Promise<FightResult>
  /** The online demo's scan: the player taps a spot instead of scanning its code. Needs a token. */
  fight(poiId: string): Promise<ScanResult>
  /** The online demo: saves the account with the Google account of a credential from Google's button. */
  saveWithGoogle(request: GoogleRequest): Promise<Profile>
  /** The online demo: signs in the player saved with that Google account, on this device. No token. */
  signInWithGoogle(request: GoogleRequest): Promise<RegisterResponse>
}

/** The venue display's endpoint. It needs no token. */
export interface DisplayApi {
  display(): Promise<DisplaySnapshot>
}

/** Endpoints of a POI tablet. */
export interface TabletApi {
  pair(request: PairRequest): Promise<PairResponse>
  tablet(): Promise<TabletSnapshot>
}

/** Endpoints of the admin panel. All but `login` need an admin token. */
export interface AdminApi {
  login(request: LoginRequest): Promise<LoginResponse>
  getConfig(): Promise<Config>
  putConfig(config: Config): Promise<Config>
  startGame(): Promise<Game>
  pauseGame(): Promise<Game>
  resumeGame(): Promise<Game>
  resetMap(): Promise<Game>
  wipeGame(request: WipeRequest): Promise<Game>
  listPOIs(): Promise<AdminPOIList>
  putPOI(poiId: string, request: POIRequest): Promise<AdminPOI>
  deletePOI(poiId: string): Promise<void>
  createPairingCode(poiId: string): Promise<PairingCodeResponse>
  listPools(): Promise<PoolList>
  getPool(bossId: string): Promise<QuestionPool>
  putPool(bossId: string, pool: QuestionPool): Promise<PoolSummary>
  getStats(): Promise<Stats>
  getPrizes(): Promise<PrizeList>
}

/** Every endpoint of `docs/API.md`. The token is the one the client was given with `getToken`. */
export type ApiClient = PlayerApi & DisplayApi & TabletApi & AdminApi

/** Where a live connection stands. */
export type LiveStatus = 'connecting' | 'open' | 'reconnecting' | 'closed'

export interface LiveHandlers {
  onMessage(message: ServerMessage): void
  onStatus(status: LiveStatus): void
  /** The server refused the token (close code 4401). The connection is closed; drop the token. */
  onRejected(): void
}

export interface LiveConnection {
  /** Closes the connection for good. */
  close(): void
  /**
   * Replaces a connection that may have died silently, for example after the phone slept.
   * Does nothing while messages are still arriving.
   */
  wake(): void
}

/** The WebSocket of `docs/API.md`, or the mock's stand-in for it. */
export interface LiveTransport {
  connect(hello: Hello, handlers: LiveHandlers): LiveConnection
}

/** What the app talks to: the real server or the mock. */
export interface Backend {
  api: ApiClient
  live: LiveTransport
}
