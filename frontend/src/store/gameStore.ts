import { isApiError } from '../api/errors.ts'
import type { Backend, LiveConnection, LiveStatus } from '../api/types.ts'
import type { AnswerResult, DisplaySnapshot, LeaderboardEntry, POI, ScanResult } from '../types/index.ts'
import { type KeyValueStorage, loadPersisted, savePersisted } from './persist.ts'
import { selectAwaitingResult } from './selectors.ts'
import { type Action, type Connection, type GameState, initialState, reduce } from './state.ts'

export interface GameActions {
  /** Sends a scanned code to the server and keeps the answer in `state.scan`. */
  scan(code: string): Promise<ScanResult>
  /** The online demo's scan: a tap on a spot. The answer is kept like a scan's, so the same screens follow. */
  fight(poiId: string): Promise<ScanResult>
  /** The online demo: saves the account with the Google account of a credential from Google's button. */
  saveWithGoogle(credential: string): Promise<void>
  /** The online demo: signs in as the player saved with that Google account, in place of whoever this device was. */
  signInWithGoogle(credential: string): Promise<void>
  /** Creates the player. It starts no fight: that takes a scan of a boss. */
  register(username: string, email: string, consent: boolean): Promise<void>
  /**
   * Answers the open question. Null if there is none or its time was up. With `seq`, only
   * that question is answered: a tap on question 1 must not land on question 2 that arrived meanwhile.
   */
  answer(choice: number, seq?: number): Promise<AnswerResult | null>
  leave(): Promise<void>
  submitEmail(email: string, consent: boolean): Promise<void>
  /** The player has seen the fight result. */
  acknowledgeResult(): void
  dismissScan(): void
  /** The player pressed "Later" on the email prompt. Kept across reloads; the profile asks again. */
  skipEmail(): void
  /** Asks the server for a fresh snapshot. */
  refresh(): Promise<void>
  /** Call when the page becomes visible or the network returns: checks the connection. */
  wake(): void
  /**
   * The browser says the network is gone. The connection shows as lost at once, without
   * waiting for the socket to notice by itself, which can take half a minute.
   */
  networkLost(): void
  /** The browser says the network is back: connects again and asks the server where things stand. */
  networkBack(): void
  signOut(): void
  /** The current ranking, as the venue display gets it. It is not kept in the state. */
  leaderboard(): Promise<LeaderboardEntry[]>
  /** Every POI, for the map, as the venue display gets them. Not kept in the state either. */
  pois(): Promise<POI[]>
  /** Everything the venue display gets, for the Hub. Not kept in the state either. */
  venue(): Promise<DisplaySnapshot>
}

export interface GameStore {
  getState(): GameState
  subscribe(listener: () => void): () => void
  actions: GameActions
  /** Connects, if the phone has a token. Safe to call again after `stop`. */
  start(): void
  /** Closes the connection. The state stays. */
  stop(): void
  /** The server's clock now, in Unix milliseconds. */
  serverNow(): number
}

export interface GameStoreOptions {
  /** Gets the backend. It is handed the function that reads the player's token. */
  backend: (getToken: () => string | null) => Backend
  storage: KeyValueStorage
  /** The device clock; tests replace it. */
  now?: () => number
}

/** How long the fight result may take to follow the answer that ended the fight before the app asks for it. */
const AWAITING_RESULT_MS = 1_500

const connectionOf: Record<LiveStatus, Connection> = {
  connecting: 'connecting',
  open: 'open',
  reconnecting: 'reconnecting',
  closed: 'closed',
}

export function createGameStore(options: GameStoreOptions): GameStore {
  const { storage, now = Date.now } = options
  let state = initialState(loadPersisted(storage))
  const listeners = new Set<() => void>()
  const backend = options.backend(() => state.token)
  const { api, live } = backend
  let connection: LiveConnection | null = null
  let started = false
  let awaitingTimer: ReturnType<typeof setTimeout> | undefined
  let halted = false
  // The first snapshot of every connection is the server's word on where things stand.
  let freshConnection = true

  function dispatch(action: Action) {
    const before = state
    state = reduce(state, action)
    if (state === before) return
    savePersisted(storage, before, state)
    watchAwaitingResult()
    for (const listener of [...listeners]) listener()
  }

  /**
   * The player is out of the round and the result normally follows at once, by the socket. If it
   * does not (the socket is down, say), the server's snapshot has it, so ask until it is here.
   */
  function watchAwaitingResult() {
    if (!selectAwaitingResult(state)) {
      clearTimeout(awaitingTimer)
      awaitingTimer = undefined
      return
    }
    if (awaitingTimer !== undefined || halted) return
    awaitingTimer = setTimeout(() => {
      awaitingTimer = undefined
      if (!selectAwaitingResult(state)) return
      void refresh().finally(watchAwaitingResult)
    }, AWAITING_RESULT_MS)
  }

  function disconnect() {
    connection?.close()
    connection = null
  }

  function connect() {
    disconnect()
    const token = state.token
    if (!token) return
    freshConnection = true
    connection = live.connect(
      { type: 'hello', role: 'player', token },
      {
        onMessage(message) {
          const fresh = freshConnection && message.type === 'player.snapshot'
          if (fresh) freshConnection = false
          // A message proves the socket is open, whatever a browser's `offline` event said.
          if (state.connection === 'reconnecting') dispatch({ type: 'connection', connection: 'open' })
          dispatch({ type: 'message', message, receivedAt: now(), fresh })
          // A fight that ends also moves the score, rank and cooldowns; the server's word on them is better than ours.
          if (message.type === 'fight.result' || message.type === 'game.reset') void refresh()
        },
        onStatus(status) {
          // Whatever the socket says before it is open again, what follows is a new connection's snapshot.
          if (status !== 'open') freshConnection = true
          dispatch({ type: 'connection', connection: connectionOf[status] })
        },
        onRejected: () => signOut(),
      },
    )
  }

  async function refresh() {
    if (!state.token) return
    dispatch({ type: 'loading' })
    try {
      const snapshot = await api.me()
      dispatch({ type: 'snapshot', snapshot, receivedAt: now() })
    } catch (error) {
      if (isApiError(error, 'unauthorized')) signOut()
      else dispatch({ type: 'offline' })
    }
  }

  function signOut() {
    disconnect()
    dispatch({ type: 'signedOut' })
  }

  /** Runs a request that needs the token. A token the server refuses is dropped, whichever request met it. */
  async function authorized<T>(request: Promise<T>): Promise<T> {
    try {
      return await request
    } catch (error) {
      if (isApiError(error, 'unauthorized')) signOut()
      throw error
    }
  }

  async function scan(code: string): Promise<ScanResult> {
    let result: ScanResult
    try {
      result = await api.scan({ code })
    } catch (error) {
      if (!isApiError(error, 'unauthorized') || !state.token) throw error
      // The server does not know this token any more: scan as a new player instead.
      signOut()
      result = await api.scan({ code })
    }
    dispatch({ type: 'scanned', code, result, receivedAt: now() })
    return result
  }

  async function fight(poiId: string): Promise<ScanResult> {
    const result = await authorized(api.fight(poiId))
    dispatch({ type: 'scanned', code: poiId, result, receivedAt: now() })
    return result
  }

  async function saveWithGoogle(credential: string) {
    const profile = await authorized(api.saveWithGoogle({ credential }))
    dispatch({ type: 'profile', profile })
  }

  async function signInWithGoogle(credential: string) {
    const response = await api.signInWithGoogle({ credential })
    // A guest this device was is left behind: nothing of theirs may show as the saved player's.
    if (state.token) signOut()
    dispatch({ type: 'registered', response, receivedAt: now() })
    connect()
  }

  async function register(username: string, email: string, consent: boolean) {
    const response = await api.register({ username, code: '', email: email.trim(), consent })
    dispatch({ type: 'registered', response, receivedAt: now() })
    connect()
  }

  async function answer(choice: number, seq?: number): Promise<AnswerResult | null> {
    const { round, question } = state
    if (!round || !question) return null
    if (seq !== undefined && seq !== question.seq) return null
    try {
      const result = await authorized(api.answer(round.id, { seq: question.seq, choice }))
      dispatch({ type: 'answered', result })
      return result
    } catch (error) {
      // Too late: the miss reaches the app as a message of its own.
      if (isApiError(error, 'question_closed')) return null
      if (isApiError(error, 'not_in_round') || isApiError(error, 'round_not_found')) {
        void refresh()
        return null
      }
      throw error
    }
  }

  async function leave() {
    const round = state.round
    if (!round) return
    try {
      const result = await authorized(api.leave(round.id))
      dispatch({ type: 'fightEnded', result })
    } catch (error) {
      // The round ended before the request got there: the result is waiting on the server.
      if (isApiError(error, 'not_in_round') || isApiError(error, 'round_not_found')) return refresh()
      throw error
    }
  }

  async function submitEmail(email: string, consent: boolean) {
    const profile = await authorized(api.setEmail({ email: email.trim(), consent }))
    dispatch({ type: 'profile', profile })
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    actions: {
      leaderboard: () => api.display().then((display) => display.leaderboard),
      pois: () => api.display().then((display) => display.pois),
      venue: () => api.display(),

      scan,
      fight,
      saveWithGoogle,
      signInWithGoogle,
      register,
      answer,
      leave,
      submitEmail,
      acknowledgeResult: () => dispatch({ type: 'acknowledge' }),
      dismissScan: () => dispatch({ type: 'dismissScan' }),
      skipEmail: () => dispatch({ type: 'skipEmail' }),
      refresh,
      wake() {
        connection?.wake()
        if (state.token && state.connection !== 'open') void refresh()
      },
      networkLost() {
        if (halted || !state.token) return
        if (state.connection === 'open' || state.connection === 'connecting') {
          dispatch({ type: 'connection', connection: 'reconnecting' })
        }
      },
      networkBack() {
        if (halted || !state.token) return
        // The old socket may be dead without knowing it: a new one costs a snapshot at most.
        connect()
        void refresh()
      },
      signOut,
    },
    start() {
      if (started) return
      started = true
      halted = false
      if (state.token) {
        connect()
        void refresh()
      }
    },
    stop() {
      started = false
      halted = true
      clearTimeout(awaitingTimer)
      awaitingTimer = undefined
      disconnect()
    },
    serverNow: () => now() + state.clockOffsetMs,
  }
}
