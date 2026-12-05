import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSheet, peekSheet, sheetImageUrl, type SpriteSheet } from './sprites.ts'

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
