import { describe, expect, it } from 'vitest'
import { answerResult, fighter, question, round } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { BattleScreen } from './BattleScreen.tsx'
import { answerFeedback, timeFraction } from './feedback.ts'
import { frameStyle, type SpriteSheet } from './sprites.ts'

describe('answerFeedback', () => {
  it('reports a hit on the boss, a crit, and the two ways to lose health', () => {
    expect(answerFeedback(answerResult())).toEqual({ text: 'Correct! Boss −10', tone: 'good' })
    expect(answerFeedback(answerResult({ crit: true, bossDamage: 15 }))).toEqual({ text: 'Critical hit! Boss −15', tone: 'good' })
    expect(answerFeedback(answerResult({ outcome: 'wrong', bossDamage: 0, playerDamage: 20 }))).toEqual({ text: 'Wrong! You −20', tone: 'bad' })
    expect(answerFeedback(answerResult({ outcome: 'missed', bossDamage: 0, playerDamage: 10 }))).toEqual({ text: 'Too slow! You −10', tone: 'bad' })
  })
})

describe('timeFraction', () => {
  const q = question() // asked at 20 000, due at 28 000

  it('runs from 1 to 0 over the question time', () => {
    expect(timeFraction(q, 20_000)).toBe(1)
    expect(timeFraction(q, 24_000)).toBe(0.5)
    expect(timeFraction(q, 28_000)).toBe(0)
  })

  it('stays between 0 and 1 when the phone clock is off', () => {
    expect(timeFraction(q, 10_000)).toBe(1)
    expect(timeFraction(q, 99_000)).toBe(0)
  })
})

describe('frameStyle', () => {
  const sheet: SpriteSheet = {
    image: 'sheet.png',
    frameWidth: 256,
    frameHeight: 256,
    columns: 4,
    rows: 4,
    animations: {
      idle: { row: 0, frames: 4, fps: 6, loop: true },
      hurt: { row: 2, frames: 3, fps: 10, loop: false },
    },
  }

  it('scales the sheet so one frame is the wanted size, and picks the frame and row', () => {
    expect(frameStyle(sheet, '/assets/sprites/bosses/clion/sheet.json', 'hurt', 1, 128)).toMatchObject({
      width: 128,
      height: 128,
      backgroundImage: 'url("/assets/sprites/bosses/clion/sheet.png")',
      backgroundSize: '512px 512px',
      backgroundPosition: '-128px -256px',
    })
  })

  it('stays inside the animation and falls back to idle for an unknown one', () => {
    expect(frameStyle(sheet, '/s/sheet.json', 'hurt', 9, 256).backgroundPosition).toBe('-512px -512px')
    expect(frameStyle(sheet, '/s/sheet.json', 'dance', 0, 256).backgroundPosition).toBe('0px 0px')
  })
})

describe('BattleScreen', () => {
  const fighting = readyState({ round: round(), question: question(3) })

  it('shows the question, its choices and both health bars', () => {
    const html = renderWithState(<BattleScreen />, fighting)
    expect(html).toContain('Question 3')
    expect(html).toContain('>a<')
    expect(html).toContain('PyCharm')
    expect(html).toContain('role="meter"')
    expect(html).toContain('Leave fight')
  })

  it('waits for the next question between questions', () => {
    expect(renderWithState(<BattleScreen />, readyState({ round: round() }))).toContain('Next question')
  })

  it('announces each new question, and keeps their place between questions so the buttons below do not jump', () => {
    const open = renderWithState(<BattleScreen />, fighting)
    const between = renderWithState(<BattleScreen />, readyState({ round: round() }))
    // The same container holds the question and the filler, so the page below it does not move.
    for (const html of [open, between]) expect(html).toContain('class="battle__slot" aria-live="polite"')
    // The filler is not read out: only the question that follows is.
    expect(between).toContain('aria-hidden="true">Next question')
  })

  it('shows the stacks and how the last answer went', () => {
    const state = readyState({
      round: round({ fighters: [fighter({ stacks: 3 })] }),
      question: question(2),
      lastAnswer: answerResult({ crit: true, bossDamage: 15 }),
    })
    const html = renderWithState(<BattleScreen />, state)
    expect(html).toContain('x3')
    expect(html).toContain('Critical hit! Boss −15')
  })

  it('lists the others in a group fight', () => {
    const state = readyState({
      round: round({ fighters: [fighter(), fighter({ playerId: 'p2', username: 'ben', bossHealth: 65 })] }),
      question: question(),
    })
    const html = renderWithState(<BattleScreen />, state)
    expect(html).toContain('ben')
    expect(html).toContain('boss 50%')
  })

  it('draws nothing for a player who is out of the round', () => {
    const out = readyState({ round: round({ fighters: [fighter({ status: 'died' })] }) })
    expect(renderWithState(<BattleScreen />, out)).toBe('')
  })
})
