// What a screen left running all day needs: it stays awake, the cursor hides
// when nobody moves the mouse, and a click makes the page full screen.

/** The parts of the browser the kiosk uses, so a test can stand in for them. */
export interface KioskHost {
  root: { classList: { add(name: string): void; remove(name: string): void } }
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
  visible(): boolean
  /** Asks the screen to stay on; resolves to a release function, or null if the browser cannot. */
  keepAwake(): Promise<(() => void) | null>
  /** Goes full screen, if not already. */
  fullScreen(): void
}

export const IDLE_MS = 3000

/** Starts kiosk mode and returns a function that ends it. `onIdle` says whether to hide the cursor. */
export function startKiosk(host: KioskHost, onIdle: (idle: boolean) => void, idleMs = IDLE_MS): () => void {
  let stopped = false
  let release: (() => void) | null = null
  let idleTimer: ReturnType<typeof setTimeout> | undefined

  const awake = () => {
    if (stopped || !host.visible()) return
    // The browser drops the lock when the page is hidden, so ask again when it is back.
    void host.keepAwake().then((r) => {
      if (stopped) r?.()
      else {
        release?.()
        release = r
      }
    })
  }

  const moved = () => {
    onIdle(false)
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => onIdle(true), idleMs)
  }

  host.root.classList.add('bb-display-page')
  host.addEventListener('visibilitychange', awake)
  host.addEventListener('pointermove', moved)
  host.addEventListener('click', host.fullScreen)
  awake()
  moved()

  return () => {
    stopped = true
    clearTimeout(idleTimer)
    host.root.classList.remove('bb-display-page')
    host.removeEventListener('visibilitychange', awake)
    host.removeEventListener('pointermove', moved)
    host.removeEventListener('click', host.fullScreen)
    release?.()
  }
}

/** The real browser, for startKiosk. */
export function browserKioskHost(): KioskHost {
  return {
    root: document.documentElement,
    addEventListener: (type, listener) => document.addEventListener(type, listener),
    removeEventListener: (type, listener) => document.removeEventListener(type, listener),
    visible: () => document.visibilityState === 'visible',
    keepAwake: async () => {
      try {
        const lock = await navigator.wakeLock?.request('screen')
        return lock ? () => void lock.release() : null
      } catch {
        // Refused, for example on battery saver; the screen may then sleep.
        return null
      }
    },
    fullScreen: () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
    },
  }
}
