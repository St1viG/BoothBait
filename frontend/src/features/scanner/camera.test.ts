import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cameraProblem, type CameraOptions, READ_EVERY_MS, startCamera } from './camera.ts'

function fakeStream() {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() })
  return { track, stream: { getTracks: () => [track] } as unknown as MediaStream }
}

function setup(overrides: Partial<CameraOptions> = {}) {
  const camera = fakeStream()
  const video = { srcObject: null, play: vi.fn(async () => {}) } as unknown as HTMLVideoElement
  const options = {
    video,
    devices: { getUserMedia: vi.fn(async () => camera.stream) },
    read: vi.fn<CameraOptions['read']>(() => null),
    onLive: vi.fn(),
    onText: vi.fn<CameraOptions['onText']>(() => true),
    onProblem: vi.fn(),
    ...overrides,
  }
  return { ...camera, options, stop: startCamera(options) }
}

const reads = (count: number) => vi.advanceTimersByTimeAsync(READ_EVERY_MS * count)

describe('startCamera', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('asks for the back camera and reads until a code is taken, then lets the camera go', async () => {
    const read = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce('foreign').mockReturnValue('ours')
    const onText = vi.fn((text: string) => text === 'ours')
    const { options, track } = setup({ read, onText })
    await reads(10)
    expect(options.devices?.getUserMedia).toHaveBeenCalledWith({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    expect(options.onLive).toHaveBeenCalledOnce()
    expect(onText.mock.calls).toEqual([['foreign'], ['ours']])
    expect(read).toHaveBeenCalledTimes(3)
    expect(track.stop).toHaveBeenCalled()
  })

  it('stops reading and releases the camera when stopped', async () => {
    const { options, track, stop } = setup()
    await reads(2)
    stop()
    await reads(5)
    expect(options.read).toHaveBeenCalledTimes(2)
    expect(track.stop).toHaveBeenCalled()
    expect(options.video.srcObject).toBeNull()
  })

  it('releases a camera that opens after the player has left', async () => {
    const { options, track, stop } = setup()
    stop()
    await reads(2)
    expect(track.stop).toHaveBeenCalled()
    expect(options.onLive).not.toHaveBeenCalled()
    expect(options.onProblem).not.toHaveBeenCalled()
  })

  it('says why the camera cannot be used', async () => {
    const refusal = Object.assign(new Error('no'), { name: 'NotAllowedError' })
    const denied = setup({ devices: { getUserMedia: vi.fn(async () => Promise.reject(refusal)) } })
    const unsupported = setup({ devices: undefined })
    await reads(1)
    expect(denied.options.onProblem).toHaveBeenCalledWith('denied')
    expect(unsupported.options.onProblem).toHaveBeenCalledWith('unsupported')
  })

  it('reports a camera that the phone takes away, and a picture that cannot be read', async () => {
    const taken = setup()
    await reads(1)
    taken.track.dispatchEvent(new Event('ended'))
    expect(taken.options.onProblem).toHaveBeenCalledWith('failed')

    const broken = setup({
      read: () => {
        throw new Error('canvas')
      },
    })
    await reads(2)
    expect(broken.options.onProblem).toHaveBeenCalledWith('failed')
    expect(broken.track.stop).toHaveBeenCalled()
  })
})

describe('cameraProblem', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'missing'],
    ['NotReadableError', 'failed'],
  ])('reads %s as %s', (name, problem) => {
    expect(cameraProblem(Object.assign(new Error(), { name }))).toBe(problem)
  })
})
