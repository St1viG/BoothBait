import { describe, expect, it } from 'vitest'
import { ApiError } from '../../api/index.ts'
import { adminErrorText, needsLogin } from './adminErrors.ts'

describe('adminErrorText', () => {
  it('explains the codes staff can meet', () => {
    expect(adminErrorText(new ApiError('wrong_password', 'x', 401))).toBe('Wrong password.')
    expect(adminErrorText(new ApiError('poi_busy', 'x', 409))).toMatch(/round is forming or running/)
    expect(adminErrorText(new TypeError('offline'))).toMatch(/reach the server/)
  })

  it('shows the server message for config and pool problems', () => {
    expect(adminErrorText(new ApiError('invalid_config', 'rounds.joinWindowMs must be positive', 400))).toBe(
      'rounds.joinWindowMs must be positive',
    )
  })

  it('knows when to log in again', () => {
    expect(needsLogin(new ApiError('unauthorized', 'x', 401))).toBe(true)
    expect(needsLogin(new ApiError('wrong_password', 'x', 401))).toBe(false)
  })
})
