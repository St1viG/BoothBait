import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { animationMs, bossSheetUrl, frameAt, framePosition, isSpriteSheet, sheetImageUrl } from './sprite.ts'

const sheet = {
  image: 'sheet.png',
  frameWidth: 256,
  frameHeight: 256,
  columns: 4,
  rows: 4,
  animations: {
    idle: { row: 0, frames: 4, fps: 6, loop: true },
    hurt: { row: 2, frames: 3, fps: 10, loop: false },
  },
}

describe('sprite sheets', () => {
  it('finds a boss sheet by the boss id', () => {
    expect(bossSheetUrl('clion')).toBe('/assets/sprites/bosses/clion/sheet.json')
    expect(bossSheetUrl('intellij-idea')).toBe('/assets/sprites/bosses/intellij-idea/sheet.json')
    expect(sheetImageUrl('/assets/sprites/bosses/clion/sheet.json', sheet)).toBe('/assets/sprites/bosses/clion/sheet.png')
  })

  it('loops idle and holds the last frame of a one-shot', () => {
    expect(frameAt(sheet.animations.idle, 0)).toBe(0)
    expect(frameAt(sheet.animations.idle, 700)).toBe(0)
    expect(frameAt(sheet.animations.idle, 500)).toBe(3)
    expect(frameAt(sheet.animations.hurt, 10_000)).toBe(2)
    expect(animationMs(sheet.animations.hurt)).toBe(300)
  })

  it('offsets the background to the frame and row', () => {
    expect(framePosition(sheet, sheet.animations.hurt, 1, 0.5)).toBe('-128px -256px')
  })

  it('accepts every boss sheet shipped in public/', () => {
    for (const boss of ['clion', 'rustrover', 'pycharm', 'intellij-idea', 'webstorm']) {
      const path = new URL(`../../../public${bossSheetUrl(boss)}`, import.meta.url)
      const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
      expect(isSpriteSheet(parsed)).toBe(true)
      expect((parsed as typeof sheet).animations.idle).toBeDefined()
    }
  })
})
