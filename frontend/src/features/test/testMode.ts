/** Whether this tab plays in test mode (see `testGame.ts`). */

const KEY = 'bb.test'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * `?test=1` turns test mode on and `?test=0` off. The tab keeps the choice, since a fight
 * moves to other paths; closing the tab ends it, and other tabs play as before.
 */
export function asksForTestMode(search: string, storage: () => Storage): boolean {
  const asked = new URLSearchParams(search).get('test')
  try {
    if (asked === '1') storage().setItem(KEY, '1')
    if (asked === '0') storage().removeItem(KEY)
    return asked === '1' || (asked !== '0' && storage().getItem(KEY) === '1')
  } catch {
    // A browser that refuses storage only gets what the link says.
    return asked === '1'
  }
}

/** Back to the normal app, from its first page. */
export function leaveTestMode() {
  location.assign('/?test=0')
}
