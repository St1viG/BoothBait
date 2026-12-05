import type { ComponentProps, MouseEvent } from 'react'
import { navigate } from '../../pages/router.ts'

/** A link to a page of the app, followed without loading the page again. */
export function MenuLink({ href, ...props }: ComponentProps<'a'> & { href: string }) {
  function follow(event: MouseEvent) {
    // A click that asks for a new tab or window is left to the browser.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(href)
  }
  return <a {...props} href={href} onClick={follow} />
}
