import { useEffect, useRef, useState } from 'react'
import { navigate } from '../../pages/router.ts'
import { type CameraProblem, startCamera } from './camera.ts'
import { frameReader } from './decodeFrame.ts'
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

      <header className="scanner__header">
        <button className="scanner__back" type="button" aria-label="Back" onClick={() => navigate('/hub', { replace: true })}>
          <svg width="18" height="22" viewBox="0 0 5 6" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M3 0h2v1H4v1H3v2h1v1h1v1H3V5H2V4H1V2h1V1h1z" />
          </svg>
        </button>
        <h1 className="scanner__title">Scan a rune stone</h1>
      </header>

      <div className="scanner__middle">
        {problem ? (
          <div className="scanner__card scanner__problem">
            <p className="scanner__text" role="alert">
              {PROBLEMS[problem]}
            </p>
            <p className="scanner__text">A code on a screen can also be scanned with your phone&apos;s camera app. Printed rune stones only work here.</p>
            <button className="scanner__retry" type="button" onClick={() => setAttempt((count) => count + 1)}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="scanner__frame" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              {live && <div className="scanner__beam" />}
            </div>
            <p className="scanner__hint" role="status">
              {foreign ? 'That is not a BoothBait code' : live ? 'Hold the code inside the frame' : 'Opening the camera…'}
            </p>
          </>
        )}
      </div>

      <div className="scanner__card scanner__about">
        <div className="scanner__rune" aria-hidden="true">
          <svg width="26" height="34" viewBox="0 0 6 8" fill="#c99bff" shapeRendering="crispEdges">
            <path d="M2 0h2v1h1v6H4v1H2V7H1V1h1zM2 2v1h1v1h1V3H3V2zM2 5v1h2V5z" />
          </svg>
        </div>
        <div>
          <p className="scanner__card-title">Rune stones are QR codes</p>
          <p className="scanner__text">Each one hides a dungeon. Scan it to wake the boss and start the fight.</p>
        </div>
      </div>
    </div>
  )
}
