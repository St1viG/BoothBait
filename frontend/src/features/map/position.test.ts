import { describe, expect, it } from 'vitest'
import { clamp, pointOnMap } from './position.ts'

const area = { left: 100, top: 50, width: 400, height: 250 }

describe('map positions', () => {
  it('turn a tap into a share of the map', () => {
    expect(pointOnMap(area, 200, 175)).toEqual({ x: 0.25, y: 0.5 })
    expect(pointOnMap(area, 100, 50)).toEqual({ x: 0, y: 0 })
    expect(pointOnMap(area, 433, 133)).toEqual({ x: 0.83, y: 0.33 })
  })

  it('keep a tap on the border inside the map', () => {
    expect(pointOnMap(area, 98, 302)).toEqual({ x: 0, y: 1 })
  })

  it('draw a position that is not a number at the edge', () => {
    expect(clamp(Number.NaN)).toBe(0)
    expect(clamp(1.5)).toBe(1)
  })
})
