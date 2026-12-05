import { useSyncExternalStore } from 'react'

export type Route = { name: 'scan'; code: string | null } | { name: 'scanner' } | { name: 'profile' } | { name: 'home' }

/** Reads a path and query string, for example `/scan?code=abc`. Unknown paths are home. */
export function parseRoute(path: string): Route {
  const url = new URL(path, 'http://app.local')
  if (url.pathname === '/scan') return { name: 'scan', code: url.searchParams.get('code') || null }
  if (url.pathname === '/scanner') return { name: 'scanner' }
  if (url.pathname === '/profile') return { name: 'profile' }
  return { name: 'home' }
}

const NAVIGATE_EVENT = 'bb:navigate'

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener)
  window.addEventListener(NAVIGATE_EVENT, listener)
  return () => {
    window.removeEventListener('popstate', listener)
    window.removeEventListener(NAVIGATE_EVENT, listener)
  }
}

const currentPath = () => location.pathname + location.search

/** The page's path and query string, updated when the app navigates. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath, () => '/')
}

export function useRoute(): Route {
  return parseRoute(usePath())
}

/** Moves to another path without reloading. `replace` keeps the old one out of the back button. */
export function navigate(path: string, options: { replace?: boolean } = {}) {
  if (path === currentPath()) return
  if (options.replace) history.replaceState(null, '', path)
  else history.pushState(null, '', path)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
}
