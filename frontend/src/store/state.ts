import type {
  AnswerResult,
  Cooldown,
  FightResult,
  Fighter,
  Game,
  PlayerSnapshot,
  POI,
  Profile,
  Question,
  RegisterResponse,
  Round,
  ScanResult,
  ServerMessage,
} from '../types/index.ts'

/** Where the live connection stands, as far as the screens care. */
export type Connection = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'

/**
 * `loading` until the first snapshot arrives (or at once without a token), then
 * `ready`. `offline` means the server could not be reached at all.
 */
export type Boot = 'loading' | 'ready' | 'offline'

/** A copy of the running fight kept in local storage. It only helps the screen until the server answers. */
export interface FightHint {
  roundId: string
  poiId: string
  bossId: string
}

/** Where the player last scanned a code: the only place the app knows they have been. */
export interface LastSpot {
  poiId: string
  /** The device's clock when the scan was answered. */
  at: number
}

/** The scan the player is looking at, with the code it came from. */
export interface ScanView {
  code: string
  result: ScanResult
}

export interface GameState {
  /** Null for a player who has not registered. */
  token: string | null
  boot: Boot
  connection: Connection
  /** Server time minus device time. Add it to `Date.now()` to get the server's clock. */
  clockOffsetMs: number
  clockSamples: number[]
  /**
   * The server time of the newest fight event or snapshot applied. A snapshot or scan
   * answer taken before it describes the past and must not overwrite it.
   */
  eventAt: number
  game: Game | null
  profile: Profile | null
  cooldowns: Cooldown[]
  /** The round the player is in, or has just left and has not yet seen the result of. */
  round: Round | null
  /** The open question. Null between questions and outside a fight. */
  question: Question | null
  lastAnswer: AnswerResult | null
  /** The fight result waiting for the player to see it. */
  result: FightResult | null
  /** The last result the player has seen, so that a snapshot does not show it again. */
  ackedRoundId: string | null
  scan: ScanView | null
  /** `roundId:seq` of recent answers, because each reaches the app twice. */
  answerKeys: string[]
  hint: FightHint | null
  /** The id of the player who pressed "Later" on the email prompt, so a reload does not ask again. */
  emailSkippedFor: string | null
  /** Kept when the player signs out: it is where the phone was, whoever uses it. */
  lastSpot: LastSpot | null
}

export interface Persisted {
  token: string | null
  ackedRoundId: string | null
  hint: FightHint | null
  /** Optional: a phone that kept nothing has not skipped the prompt. */
  emailSkippedFor?: string | null
  /** Optional: a phone that kept nothing has not scanned yet. */
  lastSpot?: LastSpot | null
}

export function initialState(persisted: Persisted): GameState {
  return {
    token: persisted.token,
    boot: persisted.token ? 'loading' : 'ready',
    connection: 'idle',
    clockOffsetMs: 0,
    clockSamples: [],
    eventAt: 0,
    game: null,
    profile: null,
    cooldowns: [],
    round: null,
    question: null,
    lastAnswer: null,
    result: null,
    ackedRoundId: persisted.ackedRoundId,
    scan: null,
    answerKeys: [],
    hint: persisted.hint,
    emailSkippedFor: persisted.emailSkippedFor ?? null,
    lastSpot: persisted.lastSpot ?? null,
  }
}

export type Action =
  /**
   * `fresh` marks the first snapshot of a new connection. Nothing newer can be on its way, so it
   * replaces what the app holds even if the server's clock is behind it, as after a restart.
   */
  | { type: 'message'; message: ServerMessage; receivedAt: number; fresh?: boolean }
  | { type: 'snapshot'; snapshot: PlayerSnapshot; receivedAt: number }
  | { type: 'registered'; response: RegisterResponse; code: string; receivedAt: number }
  | { type: 'scanned'; code: string; result: ScanResult; receivedAt: number }
  | { type: 'answered'; result: AnswerResult }
  | { type: 'fightEnded'; result: FightResult }
  | { type: 'profile'; profile: Profile }
  | { type: 'acknowledge' }
  | { type: 'dismissScan' }
  | { type: 'skipEmail' }
  | { type: 'connection'; connection: Connection }
  | { type: 'loading' }
  | { type: 'offline' }
  | { type: 'signedOut' }

const CLOCK_WINDOW = 8
/** A server clock this far from the samples taken so far has moved: the old samples say nothing about it. */
const CLOCK_JUMP_MS = 2_000
const ANSWER_KEYS = 40

/**
 * Each message reaches the phone later than the server sent it, so every sample of
 * the clock offset is too small by the delay. The largest of the recent samples is
 * the one with the least delay.
 */
function withClock(state: GameState, serverTime: number, receivedAt: number): GameState {
  const clockSamples = [...state.clockSamples, serverTime - receivedAt].slice(-CLOCK_WINDOW)
  return { ...state, clockSamples, clockOffsetMs: Math.max(...clockSamples) }
}

/** The player's own fighter in a round. */
export function fighterOf(round: Round | null, playerId: string | undefined): Fighter | null {
  if (!round || !playerId) return null
  return round.fighters.find((fighter) => fighter.playerId === playerId) ?? null
}

/** Whether the player is in a forming or running round and not yet out of it. */
export function isInRound(round: Round | null, playerId: string | undefined): boolean {
  if (!round || round.status === 'ended') return false
  const fighter = fighterOf(round, playerId)
  return fighter?.status === 'waiting' || fighter?.status === 'fighting'
}

function hintFor(round: Round | null): FightHint | null {
  return round ? { roundId: round.id, poiId: round.poiId, bossId: round.bossId } : null
}

function upsertCooldown(cooldowns: Cooldown[], cooldown: Cooldown): Cooldown[] {
  return [...cooldowns.filter((existing) => existing.poiId !== cooldown.poiId), cooldown]
}

function applySnapshot(state: GameState, snapshot: PlayerSnapshot, receivedAt: number): GameState {
  const clocked = withClock(state, snapshot.serverTime, receivedAt)
  // An answer to a request can reach the app after messages that are newer than it. The first
  // snapshot is always taken, because there is nothing to protect yet.
  if (state.profile && snapshot.serverTime < state.eventAt) return { ...clocked, boot: 'ready' }
  const next = { ...clocked, eventAt: Math.max(clocked.eventAt, snapshot.serverTime) }
  const inFight = isInRound(snapshot.round, snapshot.profile.id)
  const unseen =
    snapshot.lastResult && snapshot.lastResult.roundId !== state.ackedRoundId ? snapshot.lastResult : null
  return {
    ...next,
    boot: 'ready',
    game: snapshot.game,
    profile: snapshot.profile,
    cooldowns: snapshot.cooldowns,
    round: inFight ? snapshot.round : null,
    question: inFight ? snapshot.question : null,
    // A fight in progress hides a result; a result the player has not seen yet is shown once the fight is over.
    result: inFight ? null : (unseen ?? state.result),
    hint: inFight ? hintFor(snapshot.round) : null,
  }
}

/** What a scan changes, shared by `scanned` and `registered`. */
function applyScan(state: GameState, code: string, result: ScanResult, receivedAt: number): GameState {
  let next = withClock(state, result.serverTime, receivedAt)
  next = { ...next, scan: { code, result }, lastSpot: { poiId: result.poi.id, at: receivedAt } }
  if ((result.outcome === 'joined' || result.outcome === 'already_fighting') && result.round) {
    const same = next.round?.id === result.round.id
    // A scan of the fight the player is already in must not lose its question, and its answer
    // may be older than a round update that came in first.
    const older = same && result.serverTime < next.eventAt
    // Starting a new fight means the last result has been seen.
    next = {
      ...next,
      round: older ? next.round : result.round,
      question: same ? next.question : null,
      result: null,
      ackedRoundId: next.result ? next.result.roundId : next.ackedRoundId,
      hint: hintFor(result.round),
      eventAt: Math.max(next.eventAt, result.serverTime),
    }
  }
  if (result.outcome === 'cooldown' && result.retryAt !== null) {
    next = {
      ...next,
      cooldowns: upsertCooldown(next.cooldowns, { poiId: result.poi.id, poiName: result.poi.name, endsAt: result.retryAt }),
    }
  }
  return next
}

function applyAnswer(state: GameState, result: AnswerResult): GameState {
  const key = `${result.roundId}:${result.seq}`
  if (state.answerKeys.includes(key)) return state
  const round =
    state.round?.id === result.roundId
      ? {
          ...state.round,
          fighters: state.round.fighters.map((fighter) => (fighter.playerId === result.playerId ? result.fighter : fighter)),
        }
      : state.round
  return {
    ...state,
    round,
    lastAnswer: result,
    answerKeys: [...state.answerKeys, key].slice(-ANSWER_KEYS),
    question: state.question?.seq === result.seq ? null : state.question,
  }
}

function applyFightEnd(state: GameState, result: FightResult): GameState {
  // A result the player has already seen can reach the app again, from the other of the two routes it takes.
  if (result.roundId === state.ackedRoundId) return state
  let cooldowns = state.cooldowns
  if (result.cooldownEndsAt !== null) {
    const poiName = state.scan?.result.poi.id === result.poiId ? state.scan.result.poi.name : result.poiId
    const known = cooldowns.find((cooldown) => cooldown.poiId === result.poiId)
    cooldowns = upsertCooldown(cooldowns, { poiId: result.poiId, poiName: known?.poiName ?? poiName, endsAt: result.cooldownEndsAt })
  }
  const profile = state.profile
    ? {
        ...state.profile,
        score: result.score,
        needsEmail: state.profile.emailStatus === 'none' ? true : state.profile.needsEmail,
      }
    : state.profile
  return { ...state, result, question: null, cooldowns, profile, hint: null }
}

function applyFlag(state: GameState, poi: POI): GameState {
  if (!state.profile) return state
  const mine = poi.holder?.playerId === state.profile.id
  const others = state.profile.flags.filter((flag) => flag.id !== poi.id)
  return { ...state, profile: { ...state.profile, flags: mine ? [...others, poi] : others } }
}

function applyRound(state: GameState, round: Round): GameState {
  const me = state.profile?.id
  const known = state.round?.id === round.id
  // Another fight at the same POI is not the player's, and neither is one they are already out of.
  if (!known && !isInRound(round, me)) return state
  return { ...state, round, hint: isInRound(round, me) ? hintFor(round) : state.hint }
}

const FIGHT_MESSAGES: ReadonlySet<ServerMessage['type']> = new Set(['round.updated', 'question', 'answer.result', 'fight.result'])

/** Forgets what the app knows of the server's time, so that a snapshot from a clock that went back is taken. */
function forgetTime(state: GameState, serverTime: number, receivedAt: number): GameState {
  const moved = Math.abs(serverTime - receivedAt - state.clockOffsetMs) > CLOCK_JUMP_MS
  return { ...state, eventAt: 0, clockSamples: moved ? [] : state.clockSamples }
}

function applyMessage(state: GameState, message: ServerMessage, receivedAt: number, fresh: boolean): GameState {
  if (fresh && message.type === 'player.snapshot') state = forgetTime(state, message.data.serverTime, receivedAt)
  let next = withClock(state, message.at, receivedAt)
  if (FIGHT_MESSAGES.has(message.type)) next = { ...next, eventAt: Math.max(next.eventAt, message.at) }
  switch (message.type) {
    case 'player.snapshot':
      return applySnapshot(next, message.data, receivedAt)
    case 'round.updated':
      return applyRound(next, message.data)
    case 'question':
      return message.data.playerId === next.profile?.id ? { ...next, question: message.data.question } : next
    case 'answer.result':
      return message.data.playerId === next.profile?.id ? applyAnswer(next, message.data) : next
    case 'fight.result':
      return applyFightEnd(next, message.data)
    case 'flag.captured':
      return applyFlag(next, message.data)
    case 'game.updated':
      return { ...next, game: message.data }
    case 'game.reset':
      // A snapshot follows, but the cleared flags and cooldowns can show at once.
      return { ...next, cooldowns: [], profile: next.profile ? { ...next.profile, flags: [] } : null }
    default:
      return next
  }
}

export function reduce(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'message':
      return applyMessage(state, action.message, action.receivedAt, action.fresh === true)
    case 'snapshot':
      return applySnapshot(state, action.snapshot, action.receivedAt)
    case 'registered':
      return applyScan(
        { ...state, token: action.response.token, profile: action.response.profile, boot: 'ready' },
        action.code,
        action.response.scan,
        action.receivedAt,
      )
    case 'scanned':
      return applyScan(state, action.code, action.result, action.receivedAt)
    case 'answered':
      return applyAnswer(state, action.result)
    case 'fightEnded':
      return applyFightEnd(state, action.result)
    case 'profile':
      return { ...state, profile: action.profile }
    case 'acknowledge': {
      if (!state.result) return state
      const roundId = state.result.roundId
      return {
        ...state,
        ackedRoundId: roundId,
        result: null,
        question: null,
        round: state.round?.id === roundId ? null : state.round,
        // A scan that led to the fight is over with it.
        scan: null,
        hint: null,
      }
    }
    case 'dismissScan':
      return { ...state, scan: null }
    case 'skipEmail':
      return state.profile ? { ...state, emailSkippedFor: state.profile.id } : state
    case 'connection':
      return { ...state, connection: action.connection }
    case 'loading':
      return state.boot === 'offline' ? { ...state, boot: 'loading' } : state
    case 'offline':
      return state.boot === 'loading' ? { ...state, boot: 'offline' } : state
    case 'signedOut':
      return { ...initialState({ token: null, ackedRoundId: null, hint: null, lastSpot: state.lastSpot }), connection: state.connection }
  }
}
