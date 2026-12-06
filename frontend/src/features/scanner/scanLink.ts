// A spot's or the booth's code that never changes, as a printed rune stone holds it:
// `<poi>.static.<signature>` or `<poi>.booth.<signature>` (`backend/internal/qr`).
const BARE_CODE = /^[a-z0-9-]+\.(static|booth)\.[A-Za-z0-9_-]{22}$/

/**
 * Reads the code out of a scanned QR code, if it holds one of this game: a scan link
 * (`<PUBLIC_URL>/scan?code=...`) or a fixed code on its own. A bare code names no web
 * address, so it stays good wherever the game is hosted, and only this scanner can use it.
 *
 * Only the code is taken from a link: it goes to this app's own server, and the scanned
 * address is never opened. The host is therefore not checked, so a tunnel or a second
 * host name keeps working.
 */
export function readScanLink(text: string): string | null {
  const scanned = text.trim()
  if (BARE_CODE.test(scanned)) return scanned
  let url: URL
  try {
    url = new URL(scanned)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (!url.pathname.endsWith('/scan')) return null
  return url.searchParams.get('code') || null
}
