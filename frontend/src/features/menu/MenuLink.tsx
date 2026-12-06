import type { ComponentProps, MouseEvent } from 'react'
import { navigate } from '../../pages/router.ts'

/** A link to a page of the app, followed without loading the page again. `onFollow` takes the place of going there at once. */
export function MenuLink({ href, onFollow, ...props }: ComponentProps<'a'> & { href: string; onFollow?: () => void }) {
  function follow(event: MouseEvent) {
    // A click that asks for a new tab or window is left to the browser.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (onFollow) onFollow()
    else navigate(href)
  }
  return <a {...props} href={href} onClick={follow} />
}
