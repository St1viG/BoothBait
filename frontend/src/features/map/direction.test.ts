import { describe, expect, it } from 'vitest'
import { headingOf } from './compass.ts'
import { aroundWords, arrowAngle, mapAngle, mapWords, turn } from './direction.ts'
import { loadTopHeading } from './topHeading.ts'

const middle = { mapX: 0.5, mapY: 0.5 }

describe('the direction between two spots', () => {
  it('is measured clockwise from the top of the map', () => {
    expect(mapAngle(middle, { mapX: 0.5, mapY: 0.1 })).toBe(0)
    expect(mapAngle(middle, { mapX: 0.9, mapY: 0.5 })).toBe(90)
    expect(mapAngle(middle, { mapX: 0.5, mapY: 0.9 })).toBe(180)
    expect(mapAngle(middle, { mapX: 0.1, mapY: 0.5 })).toBe(270)
  })

  it('allows for the map being wider than it is high', () => {
    // 0.1 across is 1.6 units and 0.16 down is 1.6 units, so this is exactly up and to the right.
    expect(mapAngle(middle, { mapX: 0.6, mapY: 0.34 })).toBeCloseTo(45)
  })

  it('turns with the phone', () => {
    // The top of the map faces east (90). A spot at the top is east; facing south, east is on the left.
    expect(arrowAngle(0, 90, 180)).toBe(270)
    expect(arrowAngle(0, 90, 90)).toBe(0)
    expect(turn(-10)).toBe(350)
  })

  it('has words for both kinds of arrow', () => {
    expect(aroundWords(0)).toBe('ahead')
    expect(aroundWords(350)).toBe('ahead')
    expect(aroundWords(270)).toBe('to the left')
    expect(mapWords(135)).toBe('down and right')
  })
})

describe('the compass reading', () => {
  it('takes the iPhone heading as it is', () => {
    expect(headingOf({ alpha: 10, absolute: false, webkitCompassHeading: 75 })).toBe(75)
    expect(headingOf({ alpha: 10, absolute: false, webkitCompassHeading: -1 })).toBeNull()
  })

  it('counts an absolute alpha the other way round', () => {
    expect(headingOf({ alpha: 90, absolute: true })).toBe(270)
    expect(headingOf({ alpha: 0, absolute: true })).toBe(0)
  })

  it('allows for a phone held sideways', () => {
    expect(headingOf({ alpha: 90, absolute: true }, 90)).toBe(0)
  })

  it('ignores a reading that does not know north', () => {
    expect(headingOf({ alpha: 90, absolute: false })).toBeNull()
    expect(headingOf({ alpha: null, absolute: true })).toBeNull()
  })
})

describe('the heading of the map', () => {
  const answers = (body: string, status = 200) => () => Promise.resolve(new Response(body, { status }))

  it('is read from the file beside the picture', async () => {
    await expect(loadTopHeading(answers('{"topHeading": 400}'))).resolves.toBe(40)
  })

  it('is unknown without the file, with the app’s page in its place, or with nonsense', async () => {
    await expect(loadTopHeading(answers('', 404))).resolves.toBeNull()
    await expect(loadTopHeading(answers('<!doctype html>'))).resolves.toBeNull()
    await expect(loadTopHeading(answers('{"topHeading": "north"}'))).resolves.toBeNull()
    await expect(loadTopHeading(answers('null'))).resolves.toBeNull()
    await expect(loadTopHeading(() => Promise.reject(new Error('offline')))).resolves.toBeNull()
  })
})
