import { type RefObject, useEffect, useRef } from 'react'

/**
 * Moves keyboard and screen reader focus to the top of the page whenever `screenKey`
 * changes, so a new screen is announced from its heading instead of leaving focus on
 * a button that no longer exists. The first screen is left alone.
 */
export function useScreenFocus(root: RefObject<HTMLElement | null>, screenKey: string) {
  const previous = useRef(screenKey)
  useEffect(() => {
    if (previous.current === screenKey) return
    previous.current = screenKey
    const element = root.current
    if (!element) return
    const target = element.querySelector<HTMLElement>('h1, h2') ?? element
    // Headings are not focusable by default; -1 lets a script focus them without adding a tab stop.
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [root, screenKey])
}
