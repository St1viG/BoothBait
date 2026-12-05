import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearAdminSession, loadAdminSession, saveAdminSession } from './adminSession.ts'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  }
}

describe('admin session', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps a session until it expires', () => {
    vi.stubGlobal('sessionStorage', memoryStorage())
    saveAdminSession({ token: 't', expiresAt: 2000 })
    expect(loadAdminSession(1000)).toEqual({ token: 't', expiresAt: 2000 })
    expect(loadAdminSession(2000)).toBeNull()
    clearAdminSession()
    expect(loadAdminSession(1000)).toBeNull()
  })

  it('treats broken or missing storage as logged out', () => {
    expect(loadAdminSession(0)).toBeNull()
    vi.stubGlobal('sessionStorage', { ...memoryStorage(), getItem: () => '{"token":1}' })
    expect(loadAdminSession(0)).toBeNull()
  })
})
