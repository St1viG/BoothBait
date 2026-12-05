import { describe, expect, it } from 'vitest'
import { ApiError } from '../../api/index.ts'
import { pairingErrorText } from './tabletSession.ts'

describe('pairingErrorText', () => {
  it('explains the pairing codes booth staff can meet', () => {
    expect(pairingErrorText(new ApiError('invalid_pairing_code', 'x', 400))).toMatch(/unknown, used or expired/)
    expect(pairingErrorText(new ApiError('too_many_requests', 'x', 429))).toMatch(/Too many tries/)
  })

  it('blames the connection when no answer came', () => {
    expect(pairingErrorText(new ApiError('network', 'x'))).toMatch(/reach the server/)
    expect(pairingErrorText(new TypeError('fetch failed'))).toMatch(/reach the server/)
  })

  it('shows the server message for anything else', () => {
    expect(pairingErrorText(new ApiError('internal', 'The server failed', 500))).toBe('The server failed')
  })
})
