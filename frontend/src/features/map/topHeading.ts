import { turn } from './direction.ts'

/** Facts about the venue picture, beside it; see `public/assets/maps/README.md`. */
export const VENUE_FACTS = '/assets/maps/venue.json'

/** The compass direction the top of the map faces, or null if the venue has not said. */
export async function loadTopHeading(request: typeof fetch = fetch): Promise<number | null> {
  try {
    const response = await request(VENUE_FACTS)
    if (!response.ok) return null
    const value: unknown = await response.json()
    const heading = (value as { topHeading?: unknown } | null)?.topHeading
    return typeof heading === 'number' && Number.isFinite(heading) ? turn(heading) : null
  } catch {
    // No such file: a server that answers every path with the app sends HTML, which is not JSON.
    return null
  }
}
