import { type BeforeSendEvent, inject } from '@vercel/analytics'
import { isOnline } from './mode.ts'

/**
 * Vercel Web Analytics: page views, without cookies. Only the online demo's production build loads
 * it, because only that build is served by Vercel. Elsewhere `/_vercel/insights/` does not exist.
 */
export function startAnalytics(): void {
  if (analyticsEnabled()) inject({ mode: 'production', beforeSend: withoutQuery })
}

export function analyticsEnabled(): boolean {
  return import.meta.env.PROD && isOnline()
}

/** Keeps only the path: a scan link carries the spot's code in its query string. */
export function withoutQuery(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url)
  url.search = ''
  url.hash = ''
  return { ...event, url: url.toString() }
}
