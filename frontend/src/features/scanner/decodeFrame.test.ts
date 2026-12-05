import jsQR from 'jsqr'
import { encode } from 'uqr'
import { describe, expect, it } from 'vitest'
import { middleSquare } from './decodeFrame.ts'
import { readScanLink } from './scanLink.ts'

describe('middleSquare', () => {
  it('cuts the middle of an upright and of a wide picture, and shrinks a large one', () => {
    expect(middleSquare(720, 1280)).toEqual({ x: 0, y: 280, side: 720, scaled: 640 })
    expect(middleSquare(640, 480)).toEqual({ x: 80, y: 0, side: 480, scaled: 480 })
  })
})

describe('jsQR', () => {
  // The same drawing as the tablet's: its link must be readable by the phone's decoder.
  it("reads a tablet's link", () => {
    const link = 'https://play.example.com/scan?code=intellij-idea.176000000.AAAAAAAAAAAAAAAAAAAAAA'
    const { data, size } = encode(link, { ecc: 'M', border: 4 })
    const scale = 4
    const side = size * scale
    const pixels = new Uint8ClampedArray(side * side * 4).fill(255)
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        if (data[Math.floor(y / scale)][Math.floor(x / scale)]) pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3)
      }
    }
    const text = jsQR(pixels, side, side, { inversionAttempts: 'dontInvert' })?.data
    expect(text).toBe(link)
    expect(readScanLink(text ?? '')).toBe('intellij-idea.176000000.AAAAAAAAAAAAAAAAAAAAAA')
  })
})
