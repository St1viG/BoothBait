import { describe, expect, it } from 'vitest'
import { profile } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { checkEmail } from '../../lib/email.ts'
import { EmailScreen } from './EmailScreen.tsx'

describe('checkEmail', () => {
  it('accepts an address with consent, trimmed', () => {
    expect(checkEmail(' ana@example.com ', true)).toEqual({ ok: true, email: 'ana@example.com' })
  })

  it('refuses a bad address, and consent that was not given', () => {
    expect(checkEmail('ana', true)).toMatchObject({ ok: false })
    expect(checkEmail('ana@x', true)).toMatchObject({ ok: false })
    expect(checkEmail('ana @example.com', true)).toMatchObject({ ok: false })
    expect(checkEmail('ana@example.com', false)).toEqual({
      ok: false,
      message: 'Tick the box to let us store your email.',
      field: 'consent',
    })
  })

  it('says which field a refusal is about, so the form can mark and focus it', () => {
    expect(checkEmail('ana', true)).toMatchObject({ field: 'email' })
    expect(checkEmail('ana', false)).toMatchObject({ field: 'email' })
  })
})

describe('EmailScreen', () => {
  it('asks for the email with a consent box, and lets the player answer later', () => {
    const html = renderWithState(<EmailScreen onSkip={() => {}} />, readyState({ profile: { ...profile, needsEmail: true } }))
    expect(html).toContain('type="email"')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('stores my email')
    expect(html).toContain('Later')
    expect(html).toContain('Nice first fight, ana')
  })
})
