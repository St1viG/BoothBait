/** The longest username the server accepts, in characters. */
export const MAX_USERNAME_LENGTH = 20

export type UsernameCheck = { ok: true; username: string } | { ok: false; message: string }

/** Checks a name before sending it. The server has the last word, and also rejects names that are taken. */
export function checkUsername(raw: string): UsernameCheck {
  const username = raw.trim()
  // Counted in characters like the server does, so an emoji is one.
  const length = [...username].length
  if (length === 0) return { ok: false, message: 'Pick a name to show on the leaderboard.' }
  if (length > MAX_USERNAME_LENGTH) {
    return { ok: false, message: `Keep it to ${MAX_USERNAME_LENGTH} characters or fewer.` }
  }
  return { ok: true, username }
}
