import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type KioskHost, startKiosk } from './kiosk.ts'

function fakeHost(visible = true) {
  const listeners = new Map<string, () => void>()
  const classes = new Set<string>()
  const released = vi.fn()
  const host: KioskHost = {
    root: { classList: { add: (c) => void classes.add(c), remove: (c) => void classes.delete(c) } },
    addEventListener: (type, l) => void listeners.set(type, l),
    removeEventListener: (type) => void listeners.delete(type),
    visible: () => visible,
    keepAwake: vi.fn(async () => released),
    fullScreen: vi.fn(),
  }
  return { host, listeners, classes, released, fire: (type: string) => listeners.get(type)?.() }
}

describe('startKiosk', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('keeps the screen awake, and asks again when the page is shown again', async () => {
    const { host, fire } = fakeHost()
    startKiosk(host, () => {})
    fire('visibilitychange')
    await vi.runAllTicks()
    expect(host.keepAwake).toHaveBeenCalledTimes(2)
  })

  it('hides the cursor after a while without the mouse, and shows it on a move', () => {
    const { host, fire } = fakeHost()
    const idle: boolean[] = []
    startKiosk(host, (i) => idle.push(i), 3000)
    vi.advanceTimersByTime(3000)
    fire('pointermove')
    vi.advanceTimersByTime(2999)
    expect(idle).toEqual([false, true, false])
  })

  it('goes full screen on a click', () => {
    const { host, fire } = fakeHost()
    startKiosk(host, () => {})
    fire('click')
    expect(host.fullScreen).toHaveBeenCalled()
  })

  it('undoes everything when stopped', async () => {
    const { host, listeners, classes, released } = fakeHost()
    const stop = startKiosk(host, () => {})
    await vi.runAllTicks()
    expect(classes.has('bb-display-page')).toBe(true)
    stop()
    expect(classes.size).toBe(0)
    expect(listeners.size).toBe(0)
    expect(released).toHaveBeenCalled()
  })

  it('does not ask to stay awake while the page is hidden', () => {
    const { host } = fakeHost(false)
    startKiosk(host, () => {})
    expect(host.keepAwake).not.toHaveBeenCalled()
  })
})
