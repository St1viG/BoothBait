import { type RefObject, useEffect, useRef } from 'react'

/**
 * Moves keyboard and screen reader focus to the top of the page whenever `screenKey`
 * changes, so a new screen is announced from its heading instead of leaving focus on
 * a button that no longer exists. The first screen is left alone. `headingFirst` is
 * false for a screen where the first heading is not at the top.
 */
export function useScreenFocus(root: RefObject<HTMLElement | null>, screenKey: string, headingFirst = true) {
  const previous = useRef(screenKey)
  useEffect(() => {
    if (previous.current === screenKey) return
    previous.current = screenKey
    const element = root.current
    if (!element) return
    // A screen whose headings sit below its main content (the fight) gets focus on the page itself.
    const target = (headingFirst ? element.querySelector<HTMLElement>('h1, h2') : null) ?? element
    // Headings are not focusable by default; -1 lets a script focus them without adding a tab stop.
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [root, screenKey, headingFirst])
}
