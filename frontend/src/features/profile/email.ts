export type EmailCheck = { ok: true; email: string } | { ok: false; message: string }

/** A first look at an address before sending it. The server decides what is a real email. */
export function checkEmail(raw: string, consent: boolean): EmailCheck {
  const email = raw.trim()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { ok: false, message: 'That does not look like an email address.' }
  }
  if (!consent) return { ok: false, message: 'Tick the box to let us store your email.' }
  return { ok: true, email }
}
