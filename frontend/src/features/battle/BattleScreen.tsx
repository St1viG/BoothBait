import { useEffect, useRef, useState } from 'react'
import { describeError } from '../../api/index.ts'
import { Icon, PixelIcon } from '../../components/ui/index.ts'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { REDUCED_MOTION } from '../../hooks/useMediaQuery.ts'
import '../../lib/app-ui.css'
import { bossFlashesItself, bossHurt, bossName, bossTitle } from '../../lib/bosses.ts'
import { vibrate } from '../../lib/haptics.ts'
import { playSound } from '../../lib/sound.ts'
import { SoundToggle } from '../../lib/SoundToggle.tsx'
import {
  selectActiveRound,
  selectMyFighter,
  useGame,
  useGameActions,
  useServerNow,
} from '../../store/index.ts'
import type { Question } from '../../types/index.ts'
import './battle.css'
import { BossBubble } from './BossBubble.tsx'
import { BossHealth } from './BossHealth.tsx'
import { answerFeel, centerWithin } from './feel.ts'
import { answerFeedback, LEAVE_WARNING } from './feedback.ts'
import { Hearts } from './Hearts.tsx'
import { warmAfterBattle } from './preload.ts'
import { QuestionCard, type QuestionCardProps } from './QuestionCard.tsx'
import { QuestionTimer } from './QuestionTimer.tsx'
import { ScreenEffects } from './ScreenEffects.tsx'
import { Sprite } from './Sprite.tsx'
import { spitCue, spits, tauntCue } from './taunts.ts'
import { BACKDROP_STILL_URL, BACKDROP_URL, attackSide, bossAttack, bossSheetUrl, peekSheet } from './sprites.ts'

/** The round whose horn has started, so a screen that remounts during a fight does not play it again. */
let startRound: string | null = null

/**
 * The question and its timer, running. The clock ticks in these two and nowhere else: if the whole
 * screen followed it, the bars, sprites and rivals would be redrawn ten times a second for nothing.
 */
function LiveQuestionCard(props: Omit<QuestionCardProps, 'now'>) {
  const now = useServerNow(100)
  return <QuestionCard {...props} now={now} />
}

function LiveQuestionTimer({ question }: { question: Question | null }) {
  const now = useServerNow(100)
  return <QuestionTimer question={question} now={now} />
}

/**
 * The fight: the boss in its dungeon with its health, the player's hearts, the open question and
 * the answer buttons. Every number comes from the server; this screen only shows it and sends the taps.
 */
export function BattleScreen() {
  const actions = useGameActions()
  const round = useGame(selectActiveRound)
  const me = useGame(selectMyFighter)
  const question = useGame((state) => state.question)
  const lastAnswer = useGame((state) => state.lastAnswer)
  const particles = useRef<ParticleCanvasHandle>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const bossRef = useRef<HTMLDivElement>(null)
  const heartsRef = useRef<HTMLDivElement>(null)
  const played = useRef<string | null>(null)

  const [chosen, setChosen] = useState<{ seq: number; index: number } | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)

  // The fight begins: one start sound per round.
  const roundId = round?.id ?? null
  useEffect(() => {
    if (roundId === null || roundId === startRound) return
    startRound = roundId
    playSound('start')
  }, [roundId])

  // The result and the profile come next: fetch them now, while the fight is on.
  useEffect(() => warmAfterBattle(), [])

  // One burst per answer, whichever route it arrived by.
  const answerKey = lastAnswer ? `${lastAnswer.roundId}:${lastAnswer.seq}` : null
  useEffect(() => {
    if (!lastAnswer || answerKey === played.current || lastAnswer.roundId !== round?.id) return
    played.current = answerKey
    const feel = answerFeel(lastAnswer)
    const scene = sceneRef.current
    // No particles for a tab nobody is looking at: its frames would only pile up.
    if (scene && !document.hidden) {
      const frame = scene.getBoundingClientRect()
      for (const { effect, target } of feel.bursts) {
        const element = target === 'boss' ? bossRef.current : heartsRef.current
        if (!element) continue
        const point = centerWithin(element.getBoundingClientRect(), frame)
        particles.current?.burst(effect, point.x, point.y)
      }
    }
    for (const name of feel.sounds) playSound(name)
    if (feel.buzz !== null) vibrate(feel.buzz)
  }, [lastAnswer, answerKey, round?.id])

  // Every wrong or missed answer is one attack of the boss, counted so that two attacks can take turns.
  const missKey = lastAnswer && lastAnswer.roundId === round?.id && lastAnswer.outcome !== 'correct' ? answerKey : null
  const [attacks, setAttacks] = useState<{ key: string | null; count: number }>({ key: null, count: 0 })
  if (missKey !== null && missKey !== attacks.key) setAttacks({ key: missKey, count: attacks.count + 1 })

  // The cobra's spit comes with a sound of its own, on top of the thud.
  const spatFor = useRef<string | null>(null)
  const bossId = round?.bossId
  const spitting = bossId !== undefined && spits(bossId, bossAttack(peekSheet(bossSheetUrl(bossId)), attacks.count))
  useEffect(() => {
    if (missKey === null || missKey === spatFor.current || !spitting) return
    spatFor.current = missKey
    playSound('spit')
  }, [missKey, spitting])

  if (!round || !me) return null

  const feedbackFor = lastAnswer && lastAnswer.roundId === round.id ? lastAnswer : null
  const feedback = feedbackFor ? answerFeedback(feedbackFor) : null
  const rivals = round.fighters.filter((fighter) => fighter.playerId !== me.playerId)
  const boss = bossName(round.bossId)

  // The boss flinches when it is hit; when the player is, it attacks and the hearts shake.
  const bossHit = feedbackFor?.outcome === 'correct'
  const playerHit = feedbackFor !== null && !bossHit
  const sheet = peekSheet(bossSheetUrl(round.bossId))
  const attack = bossAttack(sheet, attacks.count)
  const hurt = bossHurt(sheet?.animations, answerKey ?? '')
  const cue = spitCue(tauntCue(round.id, question?.seq === 1, feedbackFor), round.bossId, playerHit ? attack : 'attack')

  async function choose(index: number) {
    if (!question || chosen?.seq === question.seq) return
    setChosen({ seq: question.seq, index })
    setError(null)
    try {
      await actions.answer(index, question.seq)
    } catch (failure) {
      // The tap did not reach the server: let the player try again while there is time.
      setChosen(null)
      setError(describeError(failure))
    }
  }

  async function leave() {
    setLeaving(true)
    setError(null)
    try {
      await actions.leave()
    } catch (failure) {
      setError(describeError(failure))
      setLeaving(false)
    }
  }

  const tapped = question && chosen?.seq === question.seq ? chosen.index : null

  return (
    <div className="battle" ref={sceneRef}>
      <picture className="battle__backdrop">
        <source media={REDUCED_MOTION} srcSet={BACKDROP_STILL_URL} />
        <img src={BACKDROP_URL} alt="" />
      </picture>

      {/* Mounted anew for each miss, and left to finish even if the next answer is right. */}
      {attacks.key !== null && (
        <ScreenEffects key={attacks.key} bossId={round.bossId} attack={attack} sheetUrl={bossSheetUrl(round.bossId)} scene={sceneRef} />
      )}

      <header className="battle__header">
        <BossHealth bossId={round.bossId} title={bossTitle(round.bossId)} label={boss} value={me.bossHealth} max={me.bossMaxHealth} />
      </header>

      <div className="battle__arena">
        {rivals.length > 0 && (
          <ul className="battle__rivals" aria-label="Racing you">
            {rivals.map((rival) => (
              <li key={rival.playerId} className="wood-paper wood-chip">
                <span>{rival.username}</span>
                <span>
                  {rival.status === 'fighting'
                    ? `boss ${Math.round((rival.bossHealth / Math.max(1, rival.bossMaxHealth)) * 100)}%`
                    : rival.status}
                </span>
              </li>
            ))}
          </ul>
        )}
        {/* A new key for each hit, so its flash plays again. */}
        <div
          className="battle__boss"
          ref={bossRef}
          key={bossHit ? answerKey : 'calm'}
          data-hit={bossHit}
          data-own-flash={bossFlashesItself(round.bossId)}
        >
          <div className="battle__bob">
            <Sprite
              sheetUrl={bossSheetUrl(round.bossId)}
              animation={bossHit ? hurt : playerHit ? attack : 'idle'}
              playKey={answerKey ?? undefined}
              label={bossTitle(round.bossId)}
            />
          </div>
        </div>
        <BossBubble bossId={round.bossId} cue={cue} speaker={playerHit ? attackSide(attack) : undefined} />
        {/* On the cave floor, so that no row of its own takes height from the boss. */}
        <div className="battle__corners">
          <SoundToggle className="battle__corner" />
          <div className="battle__verdict" aria-live="polite">
            {feedback && (
              <p className="wood-outline battle__feedback" data-tone={feedback.tone} key={answerKey}>
                {feedback.text}
              </p>
            )}
          </div>
          <button type="button" className="wood-btn wood-plank battle__corner battle__leave" aria-label="Leave fight" onClick={() => setConfirmLeave(true)}>
            <PixelIcon name="leave" size={20} />
          </button>
        </div>
      </div>

      <div className="battle__status">
        <div className="battle__health" key={playerHit ? answerKey : 'calm'} data-hit={playerHit}>
          <Hearts ref={heartsRef} label={me.username} value={me.health} max={me.maxHealth} />
        </div>
        <LiveQuestionTimer question={question ?? null} />
        <p className="battle__count">
          {me.stacks > 0 && (
            <span className="battle__stacks">
              <Icon name="flame" /> x{me.stacks}
            </span>
          )}
          {/* The question itself is named by its number, for screen readers. */}
          <span className="battle__number" aria-hidden="true">
            {question && `Q${question.seq}`}
          </span>
        </p>
      </div>

      {/* Polite, so a screen reader reads each new question out: nothing else says that one has arrived. */}
      <div className="battle__slot" aria-live="polite">
        {question ? (
          <LiveQuestionCard
            question={question}
            chosen={tapped}
            outcome={feedbackFor && feedbackFor.seq === question.seq ? feedbackFor.outcome : null}
            onChoose={(index) => void choose(index)}
          />
        ) : (
          <p className="wood-paper wood-scroll battle__waiting" aria-hidden="true">
            Next question…
          </p>
        )}
      </div>

      {error && (
        <p className="app__error" role="alert">
          {error}
        </p>
      )}


      {confirmLeave && (
        <div className="battle__confirm">
          <section className="wood-paper wood-dog battle__confirm-card" aria-labelledby="battle-leave">
            <span className="wood-nail" style={{ left: 10, top: 10 }} />
            <span className="wood-nail" style={{ right: 10, top: 10 }} />
            <h2 className="wood-hd" id="battle-leave">
              Leave this fight?
            </h2>
            <p>{LEAVE_WARNING}</p>
            <button type="button" className="wood-btn wood-plank battle__confirm-leave" disabled={leaving} onClick={() => void leave()}>
              <PixelIcon name="leave" size={18} /> Leave and lose points
            </button>
            <button type="button" className="wood-btn wood-sign" disabled={leaving} onClick={() => setConfirmLeave(false)}>
              Keep fighting
            </button>
          </section>
        </div>
      )}

      <ParticleCanvas ref={particles} />
    </div>
  )
}
