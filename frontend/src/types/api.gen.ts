// Code generated from backend/internal/model. DO NOT EDIT.
// To change a type, change it there and run: go test ./internal/model -update
// docs/API.md describes how the types are used.

/** APIError is the body of every failed request. */
export interface APIError {
  code: ErrorCode
  /** Message explains the error to a person. */
  message: string
}

/** AdminPOI is a POI as the admin panel edits it. */
export interface AdminPOI {
  id: POIID
  name: string
  hint: string
  kind: POIKind
  bossId: BossID | null
  capturable: boolean
  mapX: number
  mapY: number
  tabletPaired: boolean
  /** BoothURL is the booth's code, to print or show. It is null for other POIs. */
  boothUrl: string | null
}

/**
 * AdminPOIList lists the POIs and the bosses they can host, which are those with
 * a question pool.
 */
export interface AdminPOIList {
  pois: AdminPOI[]
  bosses: Boss[]
}

/** AnswerOutcome is how one question went. */
export type AnswerOutcome = 'correct' | 'wrong' | 'missed'

/** AnswerRequest answers the open question. */
export interface AnswerRequest {
  seq: number
  /**
   * Choice is an index into Question.Choices, from 0. A server sets it to -1
   * before decoding, so that a missing one is not read as the first choice.
   */
  choice: number
}

/** AnswerResult is what one answered or missed question did. */
export interface AnswerResult {
  roundId: RoundID
  playerId: PlayerID
  seq: number
  outcome: AnswerOutcome
  /** Choice is the index the player picked, or null if they missed. */
  choice: number | null
  /**
   * CorrectChoice is always null: the server never says which choice was right,
   * so that a faster player in a group fight cannot pass answers on.
   */
  correctChoice: number | null
  bossDamage: number
  playerDamage: number
  crit: boolean
  /** Fighter is the player's state after this question. */
  fighter: Fighter
}

/** Boss is a product boss that a POI can host. */
export interface Boss {
  id: BossID
  name: string
}

/** BossID names a boss and its question pool, for example "clion". */
export type BossID = string

/**
 * CancelReason says what cancelled a round. Nobody in a cancelled round gains or
 * loses points, and no cooldown starts.
 */
export type CancelReason = 'pause' | 'flag_reset' | 'map_reset' | 'game_end' | 'wipe'

/** CaptureOutcome says what a win did with the flag. */
export type CaptureOutcome = 'captured' | 'too_slow' | 'no_flag'

/**
 * CombatConfig holds health, damage and escalation. Its defaults are
 * placeholders for the balance task (I5).
 */
export interface CombatConfig {
  playerHealth: number
  /** BossHealth is the health of every boss without an entry in BossHealthByBoss. */
  bossHealth: number
  bossHealthByBoss: Partial<Record<BossID, number>>
  /** CorrectDamage is what a correct answer deals to the boss without a crit. */
  correctDamage: number
  /**
   * CritTiers are the critical hits. A correct answer that brings the stacks to
   * MinStacks or more deals that tier's damage instead of CorrectDamage; the
   * highest tier reached counts. A wrong or missed answer resets the stacks.
   */
  critTiers: CritTier[]
  /**
   * WrongDamage and MissedDamage are what the player loses on a wrong answer and
   * on a question that runs out of time.
   */
  wrongDamage: number
  missedDamage: number
  /**
   * Damage to both sides grows by DamageGrowthPercent of its base value for
   * every full EscalationStepMs since the round started.
   */
  escalationStepMs: Millis
  damageGrowthPercent: number
  /**
   * QuestionsPerDifficulty is how many questions of the sequence are asked at
   * one difficulty before it rises. The hardest difficulty lasts to the end.
   */
  questionsPerDifficulty: number
}

/**
 * Config is every setting of the admin panel. A running round keeps the settings
 * it started with. Which bosses are active follows from the bosses assigned to
 * POIs.
 */
export interface Config {
  rounds: RoundConfig
  combat: CombatConfig
  scoring: ScoringConfig
  schedule: ScheduleConfig
  prizes: Prize[]
}

/** Cooldown blocks a player from one POI for a while. */
export interface Cooldown {
  poiId: POIID
  poiName: string
  endsAt: UnixMs
}

/** CritTier is one level of critical hit. */
export interface CritTier {
  minStacks: number
  damage: number
}

/**
 * DisplaySnapshot is everything the venue display shows. It is public, so it
 * never holds emails.
 */
export interface DisplaySnapshot {
  serverTime: UnixMs
  game: Game
  pois: POI[]
  /** Rounds are all rounds forming or running. */
  rounds: Round[]
  /** Questions are the open questions of running rounds. */
  questions: RoundQuestion[]
  /** FeaturedRoundID is the fight to stream, or null to let the display choose. */
  featuredRoundId: RoundID | null
  leaderboard: LeaderboardEntry[]
  stats: Stats
  /** Feed holds the latest events, newest first. */
  feed: FeedEvent[]
}

/** EmailRequest registers a player's email. */
export interface EmailRequest {
  email: string
  /** Consent must be true: the player agrees to the email being stored. */
  consent: boolean
}

/**
 * EmailStatus says what the server knows about a player's email. Emails are not
 * verified, so a stored one is unverified.
 */
export type EmailStatus = 'none' | 'unverified' | 'verified'

/** Envelope wraps every message the server sends. */
export interface Envelope<Type extends MessageType, Data> {
  type: Type
  /** At is the server's time when it sent the message. */
  at: UnixMs
  data: Data
}

/** ErrorCode names why a request failed. */
export type ErrorCode = 'bad_request' | 'unauthorized' | 'not_found' | 'too_many_requests' | 'internal' | 'invalid_username' | 'username_taken' | 'invalid_code' | 'code_expired' | 'not_booth_code' | 'invalid_email' | 'consent_required' | 'round_not_found' | 'not_in_round' | 'question_closed' | 'invalid_choice' | 'online_only' | 'google_disabled' | 'google_invalid' | 'google_taken' | 'already_saved' | 'account_not_found' | 'invalid_pairing_code' | 'wrong_password' | 'admin_disabled' | 'invalid_config' | 'invalid_state' | 'confirmation_required' | 'invalid_poi' | 'unknown_boss' | 'booth_exists' | 'poi_busy' | 'invalid_pool'

export type EventID = string

/** FeedEvent is one message of the venue feed. */
export interface FeedEvent {
  id: EventID
  at: UnixMs
  kind: FeedKind
  /** Message is ready to show, for example "Ana captured the PyCharm flag". */
  message: string
  poiId: POIID | null
  username: string | null
}

/** FeedKind sorts feed events. */
export type FeedKind = 'player_registered' | 'round_started' | 'flag_captured' | 'player_died' | 'player_left' | 'game_started' | 'game_paused' | 'game_resumed' | 'flags_reset' | 'game_ended'

/** FightOutcome is how a fight ended for one player. */
export type FightOutcome = 'won' | 'died' | 'left' | 'beaten' | 'cancelled'

/**
 * FightResult is the end of a fight for one player. They get it as soon as they
 * are out of the round.
 */
export interface FightResult {
  roundId: RoundID
  poiId: POIID
  bossId: BossID
  outcome: FightOutcome
  /** Capture is set when the player won. */
  capture: CaptureOutcome | null
  /** CancelReason is set when the fight was cancelled. */
  cancelReason: CancelReason | null
  /** TimeMs is the player's fight time, set when they won. */
  timeMs: Millis | null
  /** HolderTimeMs and HolderName describe the holder the winner had to beat. */
  holderTimeMs: Millis | null
  holderName: string | null
  /** WinnerName is who beat the player in a group fight. */
  winnerName: string | null
  pointsDelta: number
  score: number
  /** CooldownEndsAt is null when no cooldown started. */
  cooldownEndsAt: UnixMs | null
  endedAt: UnixMs
}

/** Fighter is one player of a round, fighting their own copy of the boss. */
export interface Fighter {
  playerId: PlayerID
  username: string
  status: FighterStatus
  health: number
  maxHealth: number
  bossHealth: number
  bossMaxHealth: number
  stacks: number
  /**
   * TimeMs is how long the player took to kill the boss, from the start of the
   * round. It is null unless they did.
   */
  timeMs: Millis | null
}

/** FighterStatus is where one player of a round stands. */
export type FighterStatus = 'waiting' | 'fighting' | 'won' | 'died' | 'left' | 'beaten' | 'cancelled'

/** FlagHolder is who holds a flag. */
export interface FlagHolder {
  playerId: PlayerID
  username: string
  /** TimeMs is the fight time a winner has to beat to take the flag. */
  timeMs: Millis
  capturedAt: UnixMs
  /** PassivePointsPerMinute is what the flag earns its holder right now. */
  passivePointsPerMinute: number
}

/** Game is the state of the game that every client can see. */
export interface Game {
  status: GameStatus
  /** PauseKind is set while the game is paused. */
  pauseKind: PauseKind | null
  /** ResumesAt is when a time of peace ends. It is null during a manual pause. */
  resumesAt: UnixMs | null
  /** NextPeaceAt is when the next scheduled time of peace starts. */
  nextPeaceAt: UnixMs | null
  /** EndsAt is the scheduled end of the game. */
  endsAt: UnixMs | null
  /**
   * FightsBlockedAt is when the cutoff before the next time of peace or game end
   * begins. From then on nobody can start or join a fight.
   */
  fightsBlockedAt: UnixMs | null
  /** NextFlagResetAt is when all flags and cooldowns reset next. */
  nextFlagResetAt: UnixMs | null
}

/** GameReset announces a fresh map. A new snapshot follows it. */
export interface GameReset {
  kind: ResetKind
}

/** GameStatus is the state of the whole game. */
export type GameStatus = 'not_started' | 'running' | 'paused' | 'ended'

/**
 * GoogleRequest carries what Google's sign-in button gave the page: an ID token,
 * which the server checks with Google's keys. Only its subject, the account's
 * stable id, is kept.
 */
export interface GoogleRequest {
  credential: string
}

/** Hello is the first message of a client. */
export interface Hello {
  /** Type is always hello. */
  type: MessageType
  role: Role
  /** Token is the player or tablet token. The display sends null. */
  token: string | null
}

/** LeaderboardEntry is one player on the leaderboard. */
export interface LeaderboardEntry {
  rank: number
  playerId: PlayerID
  username: string
  score: number
  flagsHeld: number
}

/** LoginRequest logs in to the admin panel. */
export interface LoginRequest {
  password: string
}

/** LoginResponse holds an admin token. */
export interface LoginResponse {
  token: string
  expiresAt: UnixMs
}

/** MessageType names a WebSocket message. */
export type MessageType = 'hello' | 'player.snapshot' | 'tablet.snapshot' | 'display.snapshot' | 'round.updated' | 'question' | 'answer.result' | 'fight.result' | 'flag.captured' | 'feed.event' | 'game.updated' | 'game.reset' | 'ping'

/** Millis is a length of time in milliseconds. */
export type Millis = number

/** POI is a point of interest with its flag and boss. */
export interface POI {
  id: POIID
  name: string
  /** Hint tells players how to find the spot. It is empty without one. */
  hint: string
  kind: POIKind
  /** Boss is null until the admin assigns one. */
  boss: Boss | null
  /** Capturable is false for a POI without a flag. */
  capturable: boolean
  holder: FlagHolder | null
  /** CapturePoints is what capturing this flag awards right now. */
  capturePoints: number
  roundStatus: POIRoundStatus
  /**
   * MapX and MapY place the POI on the venue map, from 0 to 1, starting at the
   * top left.
   */
  mapX: number
  mapY: number
}

export type POIID = string

/** POIKind tells our booth, where players register, from the other POIs. */
export type POIKind = 'booth' | 'spot'

/** POIRequest creates or replaces a POI. */
export interface POIRequest {
  name: string
  /**
   * Hint tells players how to find the spot, at most 120 characters. Spaces
   * around it are trimmed, and it may be empty.
   */
  hint: string
  kind: POIKind
  bossId: BossID | null
  capturable: boolean
  mapX: number
  mapY: number
}

/** POIRoundStatus says what is happening at a POI. */
export type POIRoundStatus = 'idle' | 'forming' | 'running'

/** POIStats counts what happened at one POI. */
export interface POIStats {
  poiId: POIID
  players: number
  fights: number
  captures: number
}

/** PairRequest redeems a pairing code on a tablet. */
export interface PairRequest {
  pairingCode: string
}

/** PairResponse gives a tablet its token and POI. */
export interface PairResponse {
  token: string
  poi: POI
}

/** PairingCodeResponse holds a code that pairs one tablet with a POI, once. */
export interface PairingCodeResponse {
  pairingCode: string
  expiresAt: UnixMs
}

/**
 * PauseKind tells a pause by hand from a scheduled time of peace. Both work the
 * same way.
 */
export type PauseKind = 'manual' | 'scheduled'

/** PeaceWindow is a scheduled time of peace, which works like a pause. */
export interface PeaceWindow {
  startAt: UnixMs
  endAt: UnixMs
}

/** Ping shows that the connection is alive. */
export type Ping = Record<string, never>

export type PlayerID = string

/**
 * PlayerSnapshot is everything a player's app needs to draw itself, for example
 * after opening it or reconnecting.
 */
export interface PlayerSnapshot {
  serverTime: UnixMs
  game: Game
  profile: Profile
  cooldowns: Cooldown[]
  /** Round is the round the player is in, forming or running. */
  round: Round | null
  /** Question is the question the player has open. */
  question: Question | null
  /**
   * LastResult is the player's latest fight, so that one that ended while they
   * were disconnected is not missed.
   */
  lastResult: FightResult | null
}

/**
 * PlayerStats count what a player has done in the game, for the Camp page of the
 * player app. They are kept and cleared together with the score.
 */
export interface PlayerStats {
  /**
   * BossWins counts the fights won against each boss. A boss never beaten is
   * left out.
   */
  bossWins: Partial<Record<BossID, number>>
  /**
   * BossesFought are the bosses the player has fought at least once, won or
   * not, in the order they were first fought. A fight that was cancelled before
   * it started does not count.
   */
  bossesFought: BossID[]
  /** FlagsCaptured counts the flags the player took. */
  flagsCaptured: number
  /** FlagsLost counts the flags other players took from them. */
  flagsLost: number
  /**
   * AnswersRight counts right answers; AnswersTotal counts every question the
   * player answered or missed.
   */
  answersRight: number
  answersTotal: number
  /** BestStreak is the most right answers in a row within one fight. */
  bestStreak: number
}

/** PoolList lists the question pools. */
export interface PoolList {
  pools: PoolSummary[]
}

/**
 * PoolQuestion is one question of a pool, with its answer. Players get it as a
 * Question.
 */
export interface PoolQuestion {
  id: QuestionID
  difficulty: number
  topic: Topic | null
  prompt: string
  /** Code is a snippet shown below the prompt. */
  code: string | null
  answer: string
  /** Wrong holds the other choices. The server shuffles them with the answer. */
  wrong: string[]
}

/** PoolSummary counts the questions of one boss by difficulty. */
export interface PoolSummary {
  bossId: BossID
  bossName: string
  easy: number
  medium: number
  hard: number
}

/** Prize goes to the player who held a place on the leaderboard the longest. */
export interface Prize {
  place: number
  name: string
}

/** PrizeList lists the prize races. */
export interface PrizeList {
  places: PrizePlace[]
}

/** PrizePlace is the race for the prize of one place. */
export interface PrizePlace {
  place: number
  name: string
  /** WinnerIDs is who would win now. How ties are settled is still open. */
  winnerIds: PlayerID[]
  /** Standings are the players who held the place, longest first. */
  standings: Standing[]
}

/** Profile is what a player sees about themselves. */
export interface Profile {
  id: PlayerID
  username: string
  score: number
  /** Rank is the place on the leaderboard, from 1. Equal scores share a rank. */
  rank: number
  emailStatus: EmailStatus
  /**
   * NeedsEmail is true once the first fight is over, even a cancelled one, and no
   * email is registered.
   */
  needsEmail: boolean
  /**
   * Saved is true once the player has saved their account with Google, in the
   * online demo, so that they can sign in again on another device.
   */
  saved: boolean
  /** Flags are the POIs whose flag the player holds. */
  flags: POI[]
  /** Stats count what the player has done in the game. */
  stats: PlayerStats
}

/** Question is one question as a player sees it, without the answer. */
export interface Question {
  /**
   * Seq is the position in the round's sequence, from 1. The sequence is the same
   * for every fighter, and each moves through it at their own pace.
   */
  seq: number
  difficulty: number
  prompt: string
  code: string | null
  choices: string[]
  askedAt: UnixMs
  /** DeadlineAt is when the question counts as missed. */
  deadlineAt: UnixMs
}

export type QuestionID = string

/**
 * QuestionPool is the questions of one boss, as stored in
 * backend/data/questions/<bossId>.json and described in the README there. It
 * holds the answers, so of the API only the admin endpoints send it.
 */
export interface QuestionPool {
  bossId: BossID
  bossName: string
  questions: PoolQuestion[]
}

/**
 * RegisterRequest creates a player. It holds either the scanned booth code, which
 * puts the player in their first fight there, or the player's email and consent.
 */
export interface RegisterRequest {
  username: string
  /** Code is empty to register without a fight. */
  code: string
  /** Email is required without a code, and may be empty with one. */
  email: string
  /** Consent must be true if there is an email: the player agrees to it being stored. */
  consent: boolean
}

/**
 * RegisterResponse logs the new player in. Scan is the first fight, and null after
 * a registration without a booth code.
 */
export interface RegisterResponse {
  /** Token authenticates the player from now on. It is shown only here. */
  token: string
  profile: Profile
  scan: ScanResult | null
}

/** ResetKind says why flags or cooldowns were just cleared. */
export type ResetKind = 'flag_reset' | 'resume' | 'reset_map' | 'wipe'

/** Role is what a WebSocket client is. */
export type Role = 'player' | 'tablet' | 'display'

/**
 * Round is a fight at one POI. With one fighter it is a solo fight, with more a
 * group fight.
 */
export interface Round {
  id: RoundID
  poiId: POIID
  bossId: BossID
  status: RoundStatus
  createdAt: UnixMs
  /** StartsAt is the end of the join window. */
  startsAt: UnixMs
  endedAt: UnixMs | null
  endReason: RoundEndReason | null
  /** CancelReason is set when EndReason is cancelled. */
  cancelReason: CancelReason | null
  maxFighters: number
  fighters: Fighter[]
}

/** RoundConfig holds the timings of rounds and POIs. */
export interface RoundConfig {
  /** JoinWindowMs is how long others can join after the first scan. */
  joinWindowMs: Millis
  /** QuestionTimeMs is how long a player has to answer one question. */
  questionTimeMs: Millis
  /**
   * CooldownMs is how long a player who is out of a round cannot fight at that
   * POI again.
   */
  cooldownMs: Millis
  /**
   * FightCutoffMs is how long before a scheduled time of peace or game end
   * nobody can start or join a fight. Zero turns the cutoff off.
   */
  fightCutoffMs: Millis
  /** FlagResetIntervalMs is how often all flags and cooldowns reset. */
  flagResetIntervalMs: Millis
  /**
   * QRRefreshMs is how often a tablet's QR code changes. The server accepts the
   * current and the previous code.
   */
  qrRefreshMs: Millis
}

/** RoundEndReason says why a round ended. */
export type RoundEndReason = 'boss_killed' | 'no_survivors' | 'cancelled'

export type RoundID = string

/** RoundQuestion is the question one fighter has open. */
export interface RoundQuestion {
  roundId: RoundID
  playerId: PlayerID
  question: Question
}

/** RoundStatus is the stage of a round. */
export type RoundStatus = 'forming' | 'running' | 'ended'

/** ScanOutcome says what a scan led to. A refused scan is a result, not an error. */
export type ScanOutcome = 'register' | 'go_to_booth' | 'joined' | 'already_fighting' | 'not_started' | 'paused' | 'ended' | 'closing_soon' | 'unavailable' | 'holder' | 'cooldown' | 'round_running' | 'round_full'

/** ScanRequest holds the code of a scanned QR link. */
export interface ScanRequest {
  code: string
}

/** ScanResult answers a scanned QR code. */
export interface ScanResult {
  serverTime: UnixMs
  outcome: ScanOutcome
  /** POI is where the scanned code is. */
  poi: POI
  /** Round is the player's round after joined or already_fighting. */
  round: Round | null
  /** RetryAt is when the cooldown ends, or when fights reopen if that is known. */
  retryAt: UnixMs | null
}

/** ScheduleConfig holds what happens at set times. */
export interface ScheduleConfig {
  /** GameEndAt is when the game ends, or null if no end is scheduled. */
  gameEndAt: UnixMs | null
  /** PeaceWindows are the scheduled times of peace. */
  peaceWindows: PeaceWindow[]
}

/**
 * ScoringConfig holds point values. Its defaults are placeholders for the
 * balance task (I5).
 */
export interface ScoringConfig {
  /** CapturePoints is awarded for capturing a flag. */
  capturePoints: number
  /** DeathPenaltyPoints is taken from a player the boss kills or who leaves. */
  deathPenaltyPoints: number
  /**
   * A held flag earns PassivePointsPerMinute at first. The rate drops by
   * PassiveDecayPoints every PassiveDecayEveryMs until it reaches
   * PassiveFloorPointsPerMinute.
   */
  passivePointsPerMinute: number
  passiveFloorPointsPerMinute: number
  passiveDecayPoints: number
  passiveDecayEveryMs: Millis
}

/** Standing is how long a player has held one place on the leaderboard. */
export interface Standing {
  playerId: PlayerID
  username: string
  email: string | null
  heldMs: Millis
}

/** Stats are the live statistics of the game. */
export interface Stats {
  players: number
  activeRounds: number
  pois: POIStats[]
}

/** TabletQR is the code a POI tablet shows right now. */
export interface TabletQR {
  /** URL is what the QR code encodes. Clients treat the code in it as opaque. */
  url: string
  expiresAt: UnixMs
}

/** TabletSnapshot is everything a POI tablet shows. */
export interface TabletSnapshot {
  serverTime: UnixMs
  game: Game
  poi: POI
  /** Round is the round forming or running at the POI. */
  round: Round | null
  /** QR is null while nobody can scan, for example during a pause. */
  qr: TabletQR | null
}

/** Topic is what a question is about. */
export type Topic = 'language' | 'ide'

/** UnixMs is an instant, in milliseconds since the Unix epoch. */
export type UnixMs = number

/** WipeRequest deletes players, points and history. */
export interface WipeRequest {
  confirm: string
}

/** The data of each message the server sends. */
export interface ServerPayloads {
  'player.snapshot': PlayerSnapshot
  'tablet.snapshot': TabletSnapshot
  'display.snapshot': DisplaySnapshot
  'round.updated': Round
  'question': RoundQuestion
  'answer.result': AnswerResult
  'fight.result': FightResult
  'flag.captured': POI
  'feed.event': FeedEvent
  'game.updated': Game
  'game.reset': GameReset
  'ping': Ping
}

/** Any message the server sends. Narrow it by its type. */
export type ServerMessage = {
  [Type in keyof ServerPayloads]: Envelope<Type, ServerPayloads[Type]>
}[keyof ServerPayloads]
