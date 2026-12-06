import { useEffect, useRef, useState } from 'react'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { navigate } from '../../pages/router.ts'
import { type CameraProblem, startCamera } from './camera.ts'
import { frameReader } from './decodeFrame.ts'
import { RuneCircle } from './RuneCircle.tsx'
import { readScanLink } from './scanLink.ts'
import './scanner.css'

const PROBLEMS: Record<CameraProblem, string> = {
  unsupported: 'This browser cannot open the camera on this page.',
  denied: 'The camera is blocked. Allow it for this page in your browser settings, then try again.',
  missing: 'No camera was found on this device.',
  failed: 'The camera stopped working. Close other apps that use it, then try again.',
}

/** How long the note about a foreign code stays after it was last seen. */
const FOREIGN_NOTE_MS = 2_500

/** Whether the page is on the screen. The camera is let go while it is not. */
function usePageVisible(): boolean {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  useEffect(() => {
    const update = () => setVisible(!document.hidden)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return visible
}

/**
 * Scans a spot's QR code from inside the app. A code of the game is handed to the scan
 * page, which does the same as when the phone's camera app opens a link.
 */
export function ScannerScreen() {
  const video = useRef<HTMLVideoElement>(null)
  const visible = usePageVisible()
  const [attempt, setAttempt] = useState(0)
  const [live, setLive] = useState(false)
  const [problem, setProblem] = useState<CameraProblem | null>(null)
  const [foreign, setForeign] = useState(false)

  useEffect(() => {
    if (!visible || !video.current) return
    let forget: ReturnType<typeof setTimeout> | undefined
    setProblem(null)
    const stop = startCamera({
      video: video.current,
      devices: navigator.mediaDevices,
      read: frameReader(),
      onLive: () => setLive(true),
      onText: (text) => {
        const code = readScanLink(text)
        if (code === null) {
          setForeign(true)
          clearTimeout(forget)
          forget = setTimeout(() => setForeign(false), FOREIGN_NOTE_MS)
          return false
        }
        navigator.vibrate?.(40)
        navigate(`/scan?code=${encodeURIComponent(code)}`, { replace: true })
        return true
      },
      onProblem: setProblem,
    })
    return () => {
      stop()
      clearTimeout(forget)
      setLive(false)
      setForeign(false)
    }
  }, [visible, attempt])

  return (
    <div className="scanner">
      <video className="scanner__video" ref={video} data-live={live} muted playsInline aria-hidden="true" />
      {!live && (
        <p className="scanner__feed" aria-hidden="true">
          Camera feed
        </p>
      )}

      <header className="scanner__header">
        <button className="wood-btn wood-plank scanner__back" type="button" aria-label="Back to the hub" onClick={() => navigate('/hub', { replace: true })}>
          <PixelIcon name="back" size={18} />
        </button>
        <h1 className="wood-paper wood-scroll wood-hd scanner__title">Scan a rune stone</h1>
      </header>

      <div className="scanner__middle">
        {problem ? (
          <div className="wood-paper wood-dog scanner__problem">
            <span className="wood-nail" style={{ left: 10, top: 10 }} />
            <span className="wood-nail" style={{ right: 10, top: 10 }} />
            <p className="scanner__text scanner__alert" role="alert">
              {PROBLEMS[problem]}
            </p>
            <p className="scanner__text">A code on a screen can also be scanned with your phone&apos;s camera app. Printed rune stones only work here.</p>
            <button className="wood-btn wood-sign scanner__retry" type="button" onClick={() => setAttempt((count) => count + 1)}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="scanner__ring">
              <RuneCircle />
              <div className="scanner__frame" aria-hidden="true">
                <span className="wood-plank scanner__bar scanner__bar--h" style={{ left: 0, top: 0, backgroundPosition: '-10px -10px' }} />
                <span className="wood-plank scanner__bar scanner__bar--v" style={{ left: 0, top: 0, backgroundPosition: '-80px -40px' }} />
                <span className="wood-plank scanner__bar scanner__bar--h" style={{ right: 0, top: 0, backgroundPosition: '-200px -90px' }} />
                <span className="wood-plank scanner__bar scanner__bar--v" style={{ right: 0, top: 0, backgroundPosition: '-320px -20px' }} />
                <span className="wood-plank scanner__bar scanner__bar--h" style={{ left: 0, bottom: 0, backgroundPosition: '-400px -200px' }} />
                <span className="wood-plank scanner__bar scanner__bar--v" style={{ left: 0, bottom: 0, backgroundPosition: '-30px -240px' }} />
                <span className="wood-plank scanner__bar scanner__bar--h" style={{ right: 0, bottom: 0, backgroundPosition: '-150px -280px' }} />
                <span className="wood-plank scanner__bar scanner__bar--v" style={{ right: 0, bottom: 0, backgroundPosition: '-500px -130px' }} />
                <span className="wood-nail" style={{ left: 3, top: 3 }} />
                <span className="wood-nail" style={{ right: 3, top: 3 }} />
                <span className="wood-nail" style={{ left: 3, bottom: 3 }} />
                <span className="wood-nail" style={{ right: 3, bottom: 3 }} />
                {live && <div className="scanner__beam" />}
              </div>
            </div>
            <p className="scanner__hint" role="status">
              {foreign ? 'That is not a BoothBait code' : live ? 'Hold the code inside the frame' : 'Opening the camera…'}
            </p>
          </>
        )}
      </div>

      <div className="scanner__bottom">
        <div className="wood-paper wood-dog scanner__about">
          <span className="wood-tack" style={{ left: 22, top: 6 }} />
          <span className="wood-tack wood-tack--blue" style={{ right: 22, top: 6 }} />
          <div className="scanner__rune" aria-hidden="true">
            <PixelIcon name="rune" size={26} color="#8fe3d6" />
          </div>
          <div>
            <p className="wood-hd scanner__card-title">Rune stones are QR codes</p>
            <p className="scanner__text">Each one hides a dungeon. Scan it to wake the boss and start the fight.</p>
          </div>
        </div>
        <p className="scanner__tip">The code on a spot&apos;s tablet also opens the game from your phone&apos;s own camera app.</p>
      </div>
    </div>
  )
}
