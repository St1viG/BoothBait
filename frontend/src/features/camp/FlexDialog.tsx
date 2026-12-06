import { useEffect, useRef, useState } from 'react'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import type { DisplaySnapshot, Profile } from '../../types/index.ts'
import { accuracy, bossesSlain, trophies } from './campView.ts'
import { cardFile, download, drawFlexCard, shareOrDownload } from './flexCard.ts'

/** The Flex card over the Camp, with ways to save it or share it. Escape or the cross closes it. */
export function FlexDialog({ profile, venue, onClose }: { profile: Profile; venue: DisplaySnapshot | null; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const [ready, setReady] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // The card shows the numbers of the moment the dialog opened.
  const [card] = useState(() => ({
    username: profile.username,
    rank: profile.rank,
    players: venue?.leaderboard.length ?? null,
    score: profile.score,
    trophies: trophies(venue?.pois ?? null, profile.stats),
    bossesSlain: bossesSlain(profile.stats),
    flagsCaptured: profile.stats.flagsCaptured,
    accuracy: accuracy(profile.stats),
  }))

  useEffect(() => {
    close.current?.focus()
    const target = canvas.current
    if (!target) return
    let wanted = true
    void drawFlexCard(target, card).then(() => wanted && setReady(true))
    return () => {
      wanted = false
    }
  }, [card])

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function save(share: boolean) {
    if (!canvas.current) return
    const file = await cardFile(canvas.current, profile.username)
    if (!file) {
      setToast('The card could not be made. Try again.')
      return
    }
    if (!share) {
      download(file)
      setToast('Card saved for your friends')
      return
    }
    const done = await shareOrDownload(file)
    if (done !== 'cancelled') setToast(done === 'shared' ? 'Card ready for your friends' : 'Card saved for your friends')
  }

  return (
    <div className="camp-flex" role="dialog" aria-modal="true" aria-labelledby="camp-flex-title">
      <div className="camp-flex__head">
        <h2 className="wood-lbl camp-flex__title" id="camp-flex-title">
          Your flex card
        </h2>
        <button type="button" className="wood-btn wood-plank camp-flex__close" aria-label="Close" ref={close} onClick={onClose}>
          <PixelIcon name="close" size={16} />
        </button>
      </div>
      <canvas className="camp-flex__card wood-pop" ref={canvas} role="img" aria-label={`Trophy card of ${profile.username}`} />
      <div className="camp-flex__actions">
        <button type="button" className="wood-btn wood-sign" disabled={!ready} onClick={() => void save(false)}>
          <PixelIcon name="save" size={18} />
          Save image
        </button>
        <button type="button" className="wood-btn wood-plank" disabled={!ready} onClick={() => void save(true)}>
          <PixelIcon name="share" size={18} />
          Share
        </button>
      </div>
      {toast && (
        <p className="wood-paper wood-pop camp-flex__toast" role="status">
          {toast}
        </p>
      )}
    </div>
  )
}
