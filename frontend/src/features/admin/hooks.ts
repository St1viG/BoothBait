import { useCallback, useEffect, useRef, useState } from 'react'
import { adminErrorText, needsLogin } from './adminErrors.ts'

export interface Loaded<T> {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
}

/**
 * Loads data when the panel opens, again on `reload`, and every `pollMs` if set.
 * `onUnauthorized` runs when the session has expired.
 */
export function useLoad<T>(load: () => Promise<T>, onUnauthorized: () => void, pollMs?: number): Loaded<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)
  const loadRef = useRef(load)
  const authRef = useRef(onUnauthorized)
  useEffect(() => {
    loadRef.current = load
    authRef.current = onUnauthorized
  })

  useEffect(() => {
    let cancelled = false
    const run = () =>
      loadRef.current().then(
        (value) => {
          if (cancelled) return
          setData(value)
          setError(null)
          setLoading(false)
        },
        (e: unknown) => {
          if (cancelled) return
          if (needsLogin(e)) authRef.current()
          setError(adminErrorText(e))
          setLoading(false)
        },
      )
    void run()
    const timer = pollMs ? setInterval(run, pollMs) : undefined
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [version, pollMs])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data, error, loading, reload }
}

export interface Action {
  busy: boolean
  error: string | null
  /** Runs the request; resolves to its result, or undefined if it failed. */
  run: <T>(request: () => Promise<T>) => Promise<T | undefined>
  clearError: () => void
}

/** A button's request: busy while it runs, and the error text if it fails. */
export function useAction(onUnauthorized: () => void): Action {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(
    async <T,>(request: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true)
      setError(null)
      try {
        return await request()
      } catch (e) {
        if (needsLogin(e)) onUnauthorized()
        setError(adminErrorText(e))
        return undefined
      } finally {
        setBusy(false)
      }
    },
    [onUnauthorized],
  )
  return { busy, error, run, clearError: useCallback(() => setError(null), []) }
}
