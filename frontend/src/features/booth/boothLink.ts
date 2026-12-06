/**
 * The address the booth's QR code opens: the player app's registration page, `/register`. A newcomer
 * picks a name there and lands in the hub, ready to hunt a boss; a phone that already has a player
 * gets the title menu instead. Registration needs no booth code (see docs/API.md, `POST /api/players`).
 *
 * `?url=` on the booth page replaces it, for a screen opened through another address than the one
 * players reach, such as `localhost` or a local IP. Only an http or https address is taken.
 */
export function joinUrl(search: string, origin: string): string {
  const asked = new URLSearchParams(search).get('url')
  if (asked !== null && isWebAddress(asked)) return asked
  return origin + '/register'
}

function isWebAddress(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/** The address as printed under the code, for those who type it: no scheme and no slash at the end. */
export function shownAddress(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}
