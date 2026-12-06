import { describe, expect, it } from 'vitest'
import { isApiError } from '../../api/index.ts'
import { createMockAdmin, DEFAULT_CONFIG, MOCK_PASSWORD } from './mockAdmin.ts'

const admin = () => createMockAdmin({ now: () => 1_000, delayMs: 0 })

async function errorCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
    return 'none'
  } catch (error) {
    return isApiError(error) ? error.code : 'not an ApiError'
  }
}

describe('createMockAdmin', () => {
  it('logs in with the mock password only', async () => {
    const api = admin()
    expect((await api.login({ password: MOCK_PASSWORD })).token).toBeTruthy()
    expect(await errorCode(api.login({ password: 'nope' }))).toBe('wrong_password')
  })

  it('moves the game through its states and refuses the rest', async () => {
    const api = admin()
    expect(await errorCode(api.pauseGame())).toBe('invalid_state')
    expect((await api.startGame()).status).toBe('running')
    expect((await api.pauseGame()).pauseKind).toBe('manual')
    expect((await api.resumeGame()).status).toBe('running')
    expect(await errorCode(api.wipeGame({ confirm: 'wipe' }))).toBe('confirmation_required')
    expect((await api.wipeGame({ confirm: 'WIPE' })).status).toBe('not_started')
    expect((await api.display()).game.status).toBe('not_started')
  })

  it('creates, checks and deletes POIs', async () => {
    const api = admin()
    const request = { name: 'Stage', hint: '', kind: 'spot' as const, bossId: 'clion', capturable: true, mapX: 0.1, mapY: 0.2 }
    expect((await api.putPOI('stage', request)).bossId).toBe('clion')
    expect(await errorCode(api.putPOI('Bad Id', request))).toBe('invalid_poi')
    expect(await errorCode(api.putPOI('stage', { ...request, bossId: 'eclipse' }))).toBe('unknown_boss')
    expect(await errorCode(api.putPOI('stage', { ...request, kind: 'booth' }))).toBe('booth_exists')
    expect((await api.createPairingCode('stage')).pairingCode).toMatch(/^[A-Z0-9]{6}$/)
    await api.deletePOI('stage')
    expect(await errorCode(api.deletePOI('stage'))).toBe('not_found')
  })

  it('keeps the config it is given and does not share it', async () => {
    const api = admin()
    const config = await api.getConfig()
    expect(config).toEqual(DEFAULT_CONFIG)
    config.rounds.joinWindowMs = 1
    expect((await api.getConfig()).rounds.joinWindowMs).toBe(15_000)
    await api.putConfig({ ...config, prizes: [{ place: 1, name: 'Hoodie' }] })
    expect((await api.getPrizes()).places[0].name).toBe('Hoodie')
  })

  it('replaces a pool only when it is valid', async () => {
    const api = admin()
    const pool = await api.getPool('clion')
    expect((await api.putPool('clion', pool)).easy).toBe(2)
    expect(await errorCode(api.putPool('clion', { ...pool, questions: [] }))).toBe('invalid_pool')
    expect(await errorCode(api.getPool('eclipse'))).toBe('not_found')
    expect((await api.listPools()).pools).toHaveLength(5)
  })
})
