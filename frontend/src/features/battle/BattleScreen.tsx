import { useEffect, useRef, useState } from 'react'
import { describeError } from '../../api/index.ts'
import { Button, HealthBar, Icon, Panel } from '../../components/ui/index.ts'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { SHORT_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.ts'
import '../../lib/app-ui.css'
import { bossName, playerColor } from '../../lib/bosses.ts'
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
import './battle.css'
import { answerFeel, targetPoint } from './feel.ts'
import { answerFeedback, LEAVE_WARNING } from './feedback.ts'
import { warmAfterBattle } from './preload.ts'
import { QuestionCard, type QuestionCardProps } from './QuestionCard.tsx'
import { Sprite } from './Sprite.tsx'
import { bossSheetUrl, playerSheetUrl } from './sprites.ts'

/**
 * The question with its running timer. The clock ticks here and nowhere else: if the whole
 * screen followed it, the bars, sprites and rivals would be redrawn ten times a second for nothing.
 */
function LiveQuestionCard(props: Omit<QuestionCardProps, 'now'>) {
  const now = useServerNow(100)
  return <QuestionCard {...props} now={now} />
}

/**
 * The fight: both health bars, the open question and the answer buttons. Every
 * number comes from the server; this screen only shows it and sends the taps.
 */
export function BattleScreen() {
  const actions = useGameActions()
  const round = useGame(selectActiveRound)
  const me = useGame(selectMyFighter)
  const question = useGame((state) => state.question)
  const lastAnswer = useGame((state) => state.lastAnswer)
  const short = useMediaQuery(SHORT_SCREEN)
  const particles = useRef<ParticleCanvasHandle>(null)
  const arenaRef = useRef<HTMLDivElement>(null)
  const played = useRef<string | null>(null)

  const [chosen, setChosen] = useState<{ seq: number; index: number } | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)

  // The result and the profile come next: fetch them now, while the fight is on.
  useEffect(() => warmAfterBattle(), [])

  // One burst per answer, whichever route it arrived by.
  const answerKey = lastAnswer ? `${lastAnswer.roundId}:${lastAnswer.seq}` : null
  const playerSize = short ? 72 : 112
  const bossSize = short ? 96 : 144
  useEffect(() => {
    if (!lastAnswer || answerKey === played.current || lastAnswer.roundId !== round?.id) return
    played.current = answerKey
    const feel = answerFeel(lastAnswer)
    const arena = arenaRef.current
    // No particles for a tab nobody is looking at: its frames would only pile up.
    if (arena && !document.hidden) {
      const size = { width: arena.clientWidth, height: arena.clientHeight }
      for (const { effect, target } of feel.bursts) {
        const point = targetPoint(target, size, { player: playerSize, boss: bossSize })
        particles.current?.burst(effect, point.x, point.y)
      }
    }
    for (const name of feel.sounds) playSound(name)
    if (feel.buzz !== null) vibrate(feel.buzz)
  }, [lastAnswer, answerKey, round?.id, playerSize, bossSize])

  if (!round || !me) return null

  const feedbackFor = lastAnswer && lastAnswer.roundId === round.id ? lastAnswer : null
  const feedback = feedbackFor ? answerFeedback(feedbackFor) : null
  const color = playerColor(round.fighters.findIndex((fighter) => fighter.playerId === me.playerId))
  const rivals = round.fighters.filter((fighter) => fighter.playerId !== me.playerId)
  const boss = bossName(round.bossId)

  // Boss and player react to the latest answer, once each.
  const bossAnimation = feedbackFor?.outcome === 'correct' ? 'hurt' : 'idle'
  const playerAnimation =
    feedbackFor?.outcome === 'correct' ? 'attack' : feedbackFor ? 'hurt' : 'idle'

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
    <div className="battle">
      <div className="battle__bars">
        <HealthBar label={boss} value={me.bossHealth} max={me.bossMaxHealth} side="boss" />
        <HealthBar label={me.username} value={me.health} max={me.maxHealth} />
      </div>

      <div className="battle__arena" ref={arenaRef}>
        <Sprite sheetUrl={playerSheetUrl(color)} animation={playerAnimation} playKey={answerKey ?? undefined} size={playerSize} label="You" />
        <Sprite sheetUrl={bossSheetUrl(round.bossId)} animation={bossAnimation} playKey={answerKey ?? undefined} size={bossSize} flip label={boss} />
        <ParticleCanvas ref={particles} />
        <SoundToggle />
      </div>

      <div className="battle__meta" aria-live="polite">
        <span className="battle__stacks">
          {me.stacks > 0 && (
            <>
              <Icon name="flame" /> x{me.stacks}
            </>
          )}
        </span>
        {feedback && (
          <p className="battle__feedback" data-tone={feedback.tone} key={answerKey}>
            {feedback.text}
          </p>
        )}
      </div>

      {/* Polite, so a screen reader reads each new question out: nothing else says that one has arrived. */}
      <div className="battle__slot" aria-live="polite">
        {question ? (
          <LiveQuestionCard question={question} chosen={tapped} onChoose={(index) => void choose(index)} />
        ) : (
          <Panel>
            <p className="app__lead" aria-hidden="true">
              Next question…
            </p>
          </Panel>
        )}
      </div>

      {error && (
        <p className="app__error" role="alert">
          {error}
        </p>
      )}

      {rivals.length > 0 && (
        <Panel
          heading={
            <>
              <Icon name="players" /> Racing you
            </>
          }
        >
          <ul className="battle__rivals">
            {rivals.map((rival) => (
              <li key={rival.playerId}>
                <span>{rival.username}</span>
                <span>
                  {rival.status === 'fighting'
                    ? `boss ${Math.round((rival.bossHealth / Math.max(1, rival.bossMaxHealth)) * 100)}%`
                    : rival.status}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {confirmLeave ? (
        <Panel heading="Leave this fight?">
          <div className="app__stack">
            <p className="app__lead">{LEAVE_WARNING}</p>
            <Button variant="danger" block disabled={leaving} onClick={() => void leave()}>
              <Icon name="leave" /> Leave and lose points
            </Button>
            <Button variant="secondary" block disabled={leaving} onClick={() => setConfirmLeave(false)}>
              Keep fighting
            </Button>
          </div>
        </Panel>
      ) : (
        <Button variant="secondary" block onClick={() => setConfirmLeave(true)}>
          <Icon name="leave" /> Leave fight
        </Button>
      )}
    </div>
  )
}
