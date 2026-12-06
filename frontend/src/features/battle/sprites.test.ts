import { afterEach, describe, expect, it, vi } from 'vitest'
import { bossAttack, loadSheet, peekSheet, sheetImageUrl, type SpriteSheet } from './sprites.ts'

const sheet: SpriteSheet = {
  image: 'sheet.png',
  frameWidth: 64,
  frameHeight: 64,
  columns: 2,
  rows: 1,
  animations: { idle: { row: 0, frames: 2, fps: 4, loop: true } },
}

afterEach(() => vi.unstubAllGlobals())

describe('sheetImageUrl', () => {
  it('is next to the frame data', () => {
    expect(sheetImageUrl(sheet, '/assets/sprites/bosses/clion/sheet.json')).toBe('/assets/sprites/bosses/clion/sheet.png')
  })
})

describe('bossAttack', () => {
  const clip = { row: 0, frames: 2, fps: 8, loop: false }
  const twoAttacks: SpriteSheet = { ...sheet, animations: { ...sheet.animations, attack: clip, special: clip } }

  it('takes turns between the two attacks of a boss that has a special one', () => {
    expect([1, 2, 3, 4].map((nth) => bossAttack(twoAttacks, nth))).toEqual(['attack', 'special', 'attack', 'special'])
  })

  it('keeps to the one attack otherwise, also before the sheet has loaded', () => {
    expect(bossAttack(sheet, 2)).toBe('attack')
    expect(bossAttack(null, 2)).toBe('attack')
  })
})

describe('loadSheet and peekSheet', () => {
  it('downloads a sheet once, and a loaded sheet can be read at once', async () => {
    const fetchSheet = vi.fn(async () => new Response(JSON.stringify(sheet)))
    vi.stubGlobal('fetch', fetchSheet)

    expect(peekSheet('/once/sheet.json')).toBeNull()
    const [first, second] = await Promise.all([loadSheet('/once/sheet.json'), loadSheet('/once/sheet.json')])
    expect(first).toEqual(sheet)
    expect(second).toBe(first)
    expect(fetchSheet).toHaveBeenCalledTimes(1)
    // A sprite drawn after the warm-up has its frame data on the first render.
    expect(peekSheet('/once/sheet.json')).toBe(first)
  })

  it('does not keep a failed download: the next ask tries again', async () => {
    const fetchSheet = vi
      .fn()
      .mockResolvedValueOnce(new Response('nope', { status: 503 }))
      .mockImplementation(async () => new Response(JSON.stringify(sheet)))
    vi.stubGlobal('fetch', fetchSheet)

    await expect(loadSheet('/retry/sheet.json')).rejects.toThrow('503')
    expect(peekSheet('/retry/sheet.json')).toBeNull()
    await expect(loadSheet('/retry/sheet.json')).resolves.toEqual(sheet)
    expect(fetchSheet).toHaveBeenCalledTimes(2)
  })
})
