/**
 * Where the backend is. At the venue the page and the API share one host, so every path is relative
 * to the page. When the frontend is hosted apart from the API (the online demo: the page on Vercel,
 * the API on a server), `VITE_API_URL` names the API's origin at build time, for example
 * `https://boothbait-api.example.com`.
 */
export function apiBase(env: string | undefined = import.meta.env.VITE_API_URL): string {
  return (env ?? '').trim().replace(/\/+$/, '')
}

/** The WebSocket address: on the API's host when it has its own, else on the page's. */
export function socketUrl(base: string = apiBase(), page: Pick<Location, 'protocol' | 'host'> = location): string {
  if (base) return `${base.replace(/^http/, 'ws')}/api/ws`
  const secure = page.protocol === 'https:'
  return `${secure ? 'wss' : 'ws'}://${page.host}/api/ws`
}
