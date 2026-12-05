/** Why the camera cannot be used. */
export type CameraProblem = 'unsupported' | 'denied' | 'missing' | 'failed'

export function cameraProblem(error: unknown): CameraProblem {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing'
  return 'failed'
}

/** How often a picture is read: often enough to feel instant, seldom enough to spare the battery. */
export const READ_EVERY_MS = 150

export interface CameraOptions {
  video: HTMLVideoElement
  /** Absent in a browser without camera access, which includes every page served over plain HTTP. */
  devices: Pick<MediaDevices, 'getUserMedia'> | undefined
  /** Reads the QR code in the video's current picture, if there is one. */
  read: (video: HTMLVideoElement) => string | null
  onLive: () => void
  /** Called for every picture with a code in it. Return true to end the scan. */
  onText: (text: string) => boolean
  onProblem: (problem: CameraProblem) => void
}

/**
 * Shows the back camera in the video and reads codes from it until `onText` takes one
 * or the returned function is called. Either way the camera is released.
 */
export function startCamera({ video, devices, read, onLive, onText, onProblem }: CameraOptions): () => void {
  let stopped = false
  let stream: MediaStream | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    stopped = true
    clearTimeout(timer)
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
    video.srcObject = null
  }

  function fail(problem: CameraProblem) {
    if (stopped) return
    stop()
    onProblem(problem)
  }

  function next() {
    timer = setTimeout(() => {
      let text: string | null
      try {
        text = read(video)
      } catch {
        fail('failed')
        return
      }
      if (text !== null && onText(text)) stop()
      else if (!stopped) next()
    }, READ_EVERY_MS)
  }

  async function open() {
    if (!devices) {
      fail('unsupported')
      return
    }
    try {
      const opened = await devices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      // The player may have left while the browser was asking for permission.
      if (stopped) {
        opened.getTracks().forEach((track) => track.stop())
        return
      }
      stream = opened
      // The phone can take the camera away, for example for a call.
      opened.getTracks().forEach((track) => track.addEventListener('ended', () => fail('failed')))
      video.srcObject = opened
      await video.play()
    } catch (error) {
      fail(cameraProblem(error))
      return
    }
    if (stopped) return
    onLive()
    next()
  }

  void open()
  return stop
}
