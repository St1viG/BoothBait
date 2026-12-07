import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiBase, socketUrl } from './endpoint.ts'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('apiBase', () => {
  it('is the page itself when no API address is set', () => {
    expect(apiBase(undefined)).toBe('')
    expect(apiBase('')).toBe('')
    expect(apiBase('  ')).toBe('')
  })

  it('is the API address without a trailing slash, since every path starts with one', () => {
    expect(apiBase('https://api.example.com')).toBe('https://api.example.com')
    expect(apiBase('https://api.example.com/')).toBe('https://api.example.com')
    expect(apiBase(' https://api.example.com// ')).toBe('https://api.example.com')
  })

  it('reads VITE_API_URL by default', () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.com/')
    expect(apiBase()).toBe('https://api.example.com')
  })
})

describe('socketUrl', () => {
  const page = { protocol: 'https:', host: 'game.example.com' }

  it('is on the page host without an API address, secure when the page is', () => {
    expect(socketUrl('', page)).toBe('wss://game.example.com/api/ws')
    expect(socketUrl('', { protocol: 'http:', host: 'localhost:5173' })).toBe('ws://localhost:5173/api/ws')
  })

  it('is on the API host when it has its own, secure when the API is', () => {
    expect(socketUrl('https://api.example.com', page)).toBe('wss://api.example.com/api/ws')
    expect(socketUrl('http://localhost:8080', page)).toBe('ws://localhost:8080/api/ws')
  })
})
