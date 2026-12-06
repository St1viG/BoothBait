import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CountUp } from '../components/ui/index.ts'
import { countValue, easeOutCubic } from './useCountUp.ts'

describe('countValue', () => {
  it('starts at the old number and lands on the new one', () => {
    expect(countValue(0, 120, 0)).toBe(0)
    expect(countValue(0, 120, 1)).toBe(120)
    expect(countValue(0, 120, 7)).toBe(120)
  })

  it('moves fast at first and slows near the end', () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
    expect(countValue(0, 100, 0.5)).toBeGreaterThan(50)
    expect(countValue(0, 100, 0.9) - countValue(0, 100, 0.8)).toBeLessThan(countValue(0, 100, 0.2) - countValue(0, 100, 0.1))
  })

  it('counts down as well, and stays whole', () => {
    expect(countValue(100, 40, 0.5)).toBeLessThan(100)
    expect(countValue(100, 40, 0.5)).toBeGreaterThan(40)
    expect(Number.isInteger(countValue(3, 10, 0.37))).toBe(true)
  })

  it('treats a progress below zero as the start', () => {
    expect(countValue(10, 50, -1)).toBe(10)
  })
})

describe('CountUp', () => {
  it('writes the value with the format given (no animation frames outside a browser)', () => {
    expect(renderToStaticMarkup(<CountUp value={120} from={0} format={(n) => `+${n}`} />)).toBe('+120')
    expect(renderToStaticMarkup(<CountUp value={7} />)).toBe('7')
  })
})
