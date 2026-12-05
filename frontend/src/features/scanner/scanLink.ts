/**
 * Reads the code out of a scanned QR code, if it holds a scan link of this game
 * (`<PUBLIC_URL>/scan?code=...`). Only the code is taken: it goes to this app's own
 * server, and the scanned address is never opened. The host is therefore not checked,
 * so a tunnel or a second host name keeps working.
 */
export function readScanLink(text: string): string | null {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (!url.pathname.endsWith('/scan')) return null
  return url.searchParams.get('code') || null
}
