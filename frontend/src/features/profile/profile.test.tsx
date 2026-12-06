import { describe, expect, it } from 'vitest'
import { poi, profile } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { checkEmail } from '../../lib/email.ts'
import { EmailScreen } from './EmailScreen.tsx'
import { ProfileScreen } from './ProfileScreen.tsx'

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

describe('ProfileScreen', () => {
  it('shows the score, the rank and an empty flag list', () => {
    const html = renderWithState(<ProfileScreen />, readyState({ profile: { ...profile, score: 240, rank: 2 } }))
    expect(html).toContain('ana')
    expect(html).toContain('240')
    expect(html).toContain('#2')
    expect(html).toContain('no flags yet')
  })

  it('lists the flags the player holds, with what each earns', () => {
    const held = { ...poi, holder: { playerId: 'p1', username: 'ana', timeMs: 1, capturedAt: 1, passivePointsPerMinute: 8 } }
    const html = renderWithState(<ProfileScreen />, readyState({ profile: { ...profile, flags: [held] } }))
    expect(html).toContain('Main hall')
    expect(html).toContain('PyCharm')
    expect(html).toContain('+8/min')
  })

  it('lists only the cooldowns that have not ended', () => {
    const html = renderWithState(
      <ProfileScreen />,
      readyState({
        cooldowns: [
          { poiId: 'a', poiName: 'Hall', endsAt: 10_000 + 61_000 },
          { poiId: 'b', poiName: 'Cafe', endsAt: 5_000 },
        ],
      }),
    )
    expect(html).toContain('Hall')
    expect(html).toContain('1:01')
    expect(html).not.toContain('Cafe')
  })

  it('asks for an email until there is one, then confirms it', () => {
    expect(renderWithState(<ProfileScreen />, readyState({ profile: { ...profile, needsEmail: true } }))).toContain('type="email"')
    expect(renderWithState(<ProfileScreen />, readyState())).toContain('Add my email')
    const saved = renderWithState(<ProfileScreen />, readyState({ profile: { ...profile, emailStatus: 'unverified' } }))
    expect(saved).toContain('Saved')
    expect(saved).not.toContain('type="email"')
  })
})
