/** What the Hub shows, worked out from the venue's snapshot and the player. */
import { bossName, bossTitle } from '../../lib/bosses.ts'
import type { FeedEvent, LeaderboardEntry, POI, Profile } from '../../types/index.ts'
import { type Room, ROOMS } from './hubMap.ts'

/**
 * Puts the spots into the rooms of the drawn map. A boss has its own room; a spot whose room is
 * taken, or whose boss has none, gets a free one. Spots beyond the number of rooms are not drawn:
 * the venue map has them all.
 */
export function placeSpots(pois: POI[], rooms: Room[] = ROOMS): { poi: POI; room: Room }[] {
  const taken = new Map<Room, POI>()
  const waiting: POI[] = []
  for (const poi of pois) {
    const own = rooms.find((room) => room.boss === poi.boss?.id && !taken.has(room))
    if (own) taken.set(own, poi)
    else waiting.push(poi)
  }
  // Spots with a boss come before those without one.
  waiting.sort((a, b) => Number(b.boss !== null) - Number(a.boss !== null))
  for (const room of rooms) {
    if (taken.has(room)) continue
    const next = waiting.shift()
    if (next) taken.set(room, next)
  }
  return rooms.flatMap((room) => {
    const poi = taken.get(room)
    return poi ? [{ poi, room }] : []
  })
}

/** The colours of the other players' flags, as in the mockup, and the darker ink of each for text on parchment. The player's own flag is gold. */
const COLOURS = ['#7fe3b4', '#7fb0ff', '#c98cf0', '#ff8a8a', '#6fe0e8', '#e8dcc4']
const INKS = ['#1f6b4a', '#2b4f9e', '#6a3a9a', '#a12f2f', '#1f6670', '#5e4024']
const MY_COLOUR = '#f2b04c'
const MY_INK = '#8a4a0e'

function colourIndex(playerId: string): number {
  let hash = 0
  for (const char of playerId) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  return hash % COLOURS.length
}

/** A player's colour, the same on the map and on the ranking, and from one visit to the next. */
export function playerColour(playerId: string, me: string | undefined): string {
  return playerId === me ? MY_COLOUR : COLOURS[colourIndex(playerId)]!
}

/** The ink of a player's name on parchment, a darker shade of their colour. */
export function playerInk(playerId: string, me: string | undefined): string {
  return playerId === me ? MY_INK : INKS[colourIndex(playerId)]!
}

/** What a spot is called on the Hub: its boss, or its own name until it has one. */
export const dungeonName = (poi: POI): string => (poi.boss ? bossTitle(poi.boss.id) : poi.name)

/** The line under the name: the product behind a boss with a name of its own, and where it is. */
export function dungeonPlace(poi: POI): string {
  if (!poi.boss) return 'no boss yet'
  const product = bossName(poi.boss.id)
  return product === bossTitle(poi.boss.id) ? poi.name : `${product} · ${poi.name}`
}

/** Who has the flag, in a few words, for the map. */
export function markerHolder(poi: POI, me: string | undefined): string {
  if (!poi.capturable) return 'No flag'
  if (!poi.holder) return 'Unclaimed'
  return poi.holder.playerId === me ? 'You' : poi.holder.username
}

/** Who has the flag and whether a fight is on, for the card of the chosen spot. */
export function holderLine(poi: POI, me: string | undefined): string {
  const parts: string[] = []
  if (!poi.capturable) parts.push('No flag here')
  else if (!poi.holder) parts.push('Unclaimed · free to take')
  else parts.push(poi.holder.playerId === me ? 'Held by you' : `Held by ${poi.holder.username}`)
  if (poi.roundStatus === 'forming') parts.push('a fight is about to start')
  else if (poi.roundStatus === 'running') parts.push('fight in progress')
  return parts.join(' · ')
}

/** The spot the card shows until the player picks one: where they last scanned, or one with a free flag. */
export function defaultSpot(pois: POI[], hereId: string | undefined): POI | undefined {
  return pois.find((poi) => poi.id === hereId) ?? pois.find((poi) => poi.boss && poi.capturable && !poi.holder) ?? pois[0]
}

/** A number with its noun, such as `1 flag` or `2 flags`. */
export const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

const FEED_FRESH_MS = 60_000
/** How long a capture rings around its spot. */
const RING_MS = 15_000

/** How the news strip looks: plain, the player's own capture, or a flag taken from them. */
export type FeedTone = 'plain' | 'mine' | 'stolen'

/**
 * The newest event of the venue, with how long ago it was and whose it is. `stolen` holds the spots
 * whose flag the player has lost while looking at the Hub: the feed does not say who held a flag before.
 */
export function feedLine(feed: FeedEvent[], serverTime: number, players: number, username: string | undefined, stolen: ReadonlySet<string> = new Set()) {
  const latest = feed[0]
  if (!latest) return { text: `${countOf(players, 'player')} in the game. Flags change hands live.`, tag: 'live', tone: 'plain' as FeedTone }
  const age = serverTime - latest.at
  const capture = latest.kind === 'flag_captured'
  const tone: FeedTone =
    capture && latest.username === username ? 'mine' : capture && latest.poiId !== null && stolen.has(latest.poiId) ? 'stolen' : 'plain'
  return {
    text: tone === 'stolen' ? `${latest.message}. It was yours!` : latest.message,
    tag: age < FEED_FRESH_MS ? 'just now' : `${Math.floor(age / 60_000)} min ago`,
    tone,
  }
}

/** The spots whose flag `me` held in `before` and someone else holds in `after`. */
export function lostFlags(before: POI[], after: POI[], me: string | undefined): string[] {
  if (!me) return []
  const mine = new Set(before.filter((poi) => poi.holder?.playerId === me).map((poi) => poi.id))
  return after.filter((poi) => mine.has(poi.id) && poi.holder !== null && poi.holder.playerId !== me).map((poi) => poi.id)
}

/**
 * Whether the player has yet to face a spot's boss. Until they do, the Hub shows the spot by its own
 * name with the boss in shadow. A visitor has faced none.
 */
export function isSealed(poi: POI, profile: Profile | null): boolean {
  if (!poi.boss) return false
  return !(profile?.stats?.bossesFought ?? []).includes(poi.boss.id)
}

/** The name of a spot on the Hub for this player: the boss once faced, else the spot's own name. */
export const shownName = (poi: POI, profile: Profile | null): string => (isSealed(poi, profile) ? poi.name : dungeonName(poi))

/** The line under the name, for this player. */
export const shownPlace = (poi: POI, profile: Profile | null): string => (isSealed(poi, profile) ? 'boss unrevealed · sealed' : dungeonPlace(poi))

/** How much sand is left in the top of the hourglass, from 15 rows down to 0, a row a second. */
export const sandRows = (msLeft: number): number => Math.floor(msLeft / 1000) % 16

/** The spots whose flag was captured a moment ago. */
export function freshCaptures(feed: FeedEvent[], serverTime: number): Set<string> {
  return new Set(feed.flatMap((event) => (event.kind === 'flag_captured' && event.poiId && serverTime - event.at < RING_MS ? [event.poiId] : [])))
}

const asEntry = (profile: Profile): LeaderboardEntry => ({
  playerId: profile.id,
  username: profile.username,
  score: profile.score,
  rank: profile.rank,
  flagsHeld: profile.flags.length,
})

/** The player's line of the ranking: from the ranking if they are on it, else from their profile. */
export function myEntry(entries: LeaderboardEntry[], profile: Profile | null): LeaderboardEntry | null {
  if (!profile) return null
  return entries.find((entry) => entry.playerId === profile.id) ?? asEntry(profile)
}

/** The Hub's short ranking: the leaders, and the player below them if they are further down. */
export function shortRanking(entries: LeaderboardEntry[], profile: Profile | null): { top: LeaderboardEntry[]; below: LeaderboardEntry | null } {
  const place = entries.findIndex((entry) => entry.playerId === profile?.id)
  if (!profile || (place >= 0 && place < 3)) return { top: entries.slice(0, 4), below: null }
  return { top: entries.slice(0, 3), below: myEntry(entries, profile) }
}
