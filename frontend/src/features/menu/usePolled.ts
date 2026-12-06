import { useCallback, useEffect, useState } from 'react'
import { describeError } from '../../api/index.ts'

const REFRESH_MS = 10_000

/**
 * Asks for something of the venue's, and again while the page is looked at. What has arrived stays
 * when a later request fails. `request` must be the same function between renders.
 */
export function usePolled<T>(request: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () =>
      void request().then(
        (next) => {
          setData(next)
          setError(null)
        },
        (failure: unknown) => setError(describeError(failure)),
      ),
    [request],
  )

  useEffect(() => {
    load()
    const timer = setInterval(() => {
      if (!document.hidden) load()
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  return { data, error, load }
}
