/**
 * The address the booth's QR code opens: the player app, where newcomers register. Registration
 * needs no booth code any more (see docs/API.md, `POST /api/players`), so the app's own address is
 * enough.
 *
 * `?url=` on the booth page replaces it, for a screen opened through another address than the one
 * players reach, such as `localhost` or a local IP. Only an http or https address is taken.
 */
export function joinUrl(search: string, origin: string): string {
  const asked = new URLSearchParams(search).get('url')
  if (asked !== null && isWebAddress(asked)) return asked
  return origin + '/'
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
