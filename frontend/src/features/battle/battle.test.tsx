import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { answerResult, fighter, question, round } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { BattleScreen } from './BattleScreen.tsx'
import { centerWithin } from './feel.ts'
import { answerFeedback, answerState, timeFraction } from './feedback.ts'
import { cellFills } from './meters.ts'
import { QuestionTimer } from './QuestionTimer.tsx'
import { frameStyle, type SpriteSheet } from './sprites.ts'

describe('answerFeedback', () => {
  it('reports a hit on the boss, a crit, and the two ways to lose health', () => {
    expect(answerFeedback(answerResult())).toEqual({ text: 'Correct! Boss −10', tone: 'good' })
    expect(answerFeedback(answerResult({ crit: true, bossDamage: 15 }))).toEqual({ text: 'Critical hit! Boss −15', tone: 'good' })
    expect(answerFeedback(answerResult({ outcome: 'wrong', bossDamage: 0, playerDamage: 20 }))).toEqual({ text: 'Wrong! You −20', tone: 'bad' })
    expect(answerFeedback(answerResult({ outcome: 'missed', bossDamage: 0, playerDamage: 10 }))).toEqual({ text: 'Too slow! You −10', tone: 'bad' })
  })
})

describe('answerState', () => {
  it('marks only the tapped card, gold on its way and then right or wrong', () => {
    expect(answerState(1, null, null)).toBe('open')
    expect(answerState(1, 1, null)).toBe('sent')
    expect(answerState(1, 1, 'correct')).toBe('right')
    expect(answerState(1, 1, 'wrong')).toBe('wrong')
    // The server never says which answer was right, so the others are only spent.
    expect(answerState(0, 1, 'wrong')).toBe('spent')
    // A missed question, or one judged before this screen was opened: every card is spent.
    expect(answerState(2, null, 'missed')).toBe('spent')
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

describe('frameStyle without a size', () => {
  const sheet: SpriteSheet = {
    image: 'sheet.png',
    frameWidth: 256,
    frameHeight: 256,
    columns: 5,
    rows: 3,
    animations: { idle: { row: 0, frames: 5, fps: 6, loop: true }, hurt: { row: 2, frames: 3, fps: 10, loop: false } },
  }

  it('fills the container, and places the frame in percentages', () => {
    expect(frameStyle(sheet, '/s/sheet.json', 'hurt', 1)).toMatchObject({
      width: '100%',
      aspectRatio: '256 / 256',
      backgroundSize: '500% 300%',
      backgroundPosition: '25% 100%',
    })
    expect(frameStyle({ ...sheet, columns: 1, rows: 1 }, '/s/sheet.json', 'idle', 0).backgroundPosition).toBe('0% 0%')
  })
})

describe('cellFills', () => {
  it('fills the cells from the left', () => {
    expect(cellFills(130, 130, 10)).toEqual(Array(10).fill(1))
    expect(cellFills(0, 130, 4)).toEqual([0, 0, 0, 0])
    expect(cellFills(50, 100, 5)).toEqual([1, 1, 0.5, 0, 0])
  })

  it('with steps, shows any health that is left', () => {
    expect(cellFills(1, 100, 5, 8)).toEqual([0.125, 0, 0, 0, 0])
    expect(cellFills(70, 100, 5, 8)).toEqual([1, 1, 1, 0.5, 0])
  })

  it('stays within the bar', () => {
    expect(cellFills(-5, 100, 2)).toEqual([0, 0])
    expect(cellFills(500, 100, 2)).toEqual([1, 1])
    expect(cellFills(10, 0, 2)).toEqual([0, 0])
  })
})

describe('centerWithin', () => {
  it('is the middle of the target, measured from the corner of the scene', () => {
    expect(centerWithin({ left: 60, top: 100, width: 200, height: 100 }, { left: 10, top: 20, width: 390, height: 800 })).toEqual({ x: 150, y: 130 })
  })
})

describe('QuestionTimer', () => {
  const q = question() // asked at 20 000, due at 28 000

  it('empties with the time, and turns urgent near the end', () => {
    const half = renderToString(<QuestionTimer question={q} now={24_000} />)
    expect(half).toContain('aria-label="4 seconds left"')
    expect(half).toContain('width:50%')
    expect(half).toContain('data-urgent="false"')
    expect(renderToString(<QuestionTimer question={q} now={27_000} />)).toContain('data-urgent="true"')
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

  it('stands the boss in the cave, with its name on a bar of ten segments and the player in five hearts', () => {
    const state = readyState({ round: round({ bossId: 'webstorm', fighters: [fighter({ health: 60, bossHealth: 91 })] }), question: question() })
    const html = renderWithState(<BattleScreen />, state)
    expect(html).toContain('>Storm Wizard</h1>')
    expect(html).toContain('aria-label="WebStorm health"')
    expect(html).toContain('/assets/backgrounds/cave.gif')
    expect(html).toContain('/assets/backgrounds/cave.png')
    expect(html).toContain('>91</span> HP')
    expect(html.match(/battle-boss-health__segment/g)).toHaveLength(10)
    expect(html.match(/data-fill="1"/g)).toHaveLength(3)
    expect(html.match(/data-fill="0"/g)).toHaveLength(2)
    expect(html).toContain('aria-valuenow="60"')
  })

  it('tells the stylesheet when the boss art flashes by itself', () => {
    const lion = readyState({ round: round({ bossId: 'clion' }), question: question() })
    expect(renderWithState(<BattleScreen />, lion)).toContain('data-own-flash="true"')
    const dragons = readyState({ round: round({ bossId: 'intellij-idea' }), question: question() })
    expect(renderWithState(<BattleScreen />, dragons)).toContain('data-own-flash="false"')
  })

  it('lets the boss greet the player while the first question is open, and only then', () => {
    const lion = readyState({ round: round({ bossId: 'clion' }), question: question(1) })
    const html = renderWithState(<BattleScreen />, lion)
    expect(html).toContain('battle-bubble__text')
    expect(html).toMatch(/\/assets\/bubbles\/bubble-speech-[SML]+-bottom-(left|right)\.png/)
    expect(renderWithState(<BattleScreen />, readyState({ round: round({ bossId: 'clion' }), question: question(3) }))).not.toContain('battle-bubble')
  })

  it('titles a boss without a character name by its product', () => {
    const html = renderWithState(<BattleScreen />, fighting)
    expect(html).toContain('>PyCharm</h1>')
  })

  it('calls the IntelliJ IDEA boss the Twin Dragons', () => {
    const state = readyState({ round: round({ bossId: 'intellij-idea' }), question: question() })
    expect(renderWithState(<BattleScreen />, state)).toContain('>Twin Dragons</h1>')
  })

  it('puts the timer in the row of the hearts, with the number of the question', () => {
    const open = renderWithState(<BattleScreen />, fighting)
    expect(open.indexOf('role="timer"')).toBeLessThan(open.indexOf('class="battle__slot"'))
    expect(open).toContain('>Q3</span>')
    // Between questions the bar stays, empty, and is no timer.
    const between = renderWithState(<BattleScreen />, readyState({ round: round() }))
    expect(between).toContain('class="battle-timer" aria-hidden="true"')
    expect(between).not.toContain('role="timer"')
  })

  it('keeps the sound and leave buttons and the last answer in the boss area, with no row below the answers', () => {
    const state = readyState({ round: round(), question: question(2), lastAnswer: answerResult({ crit: true, bossDamage: 15 }) })
    const html = renderWithState(<BattleScreen />, state)
    const status = html.indexOf('class="battle__status"')
    for (const part of ['class="battle__corners"', 'Critical hit! Boss −15', 'aria-label="Leave fight"']) {
      expect(html.indexOf(part)).toBeGreaterThan(-1)
      expect(html.indexOf(part)).toBeLessThan(status)
    }
    expect(html).not.toContain('<footer')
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

  it('puts the boss on a plank, the question on a scroll and each answer on parchment with a wax seal', () => {
    const html = renderWithState(<BattleScreen />, fighting)
    expect(html).toContain('class="wood-plank battle-boss-health"')
    expect(html).toContain('class="wood-paper wood-scroll battle-question__box"')
    expect(html.match(/class="wood-paper battle-answer"/g)).toHaveLength(question(3).choices.length)
    expect(html.match(/class="wood-seal battle-question__letter"/g)).toHaveLength(question(3).choices.length)
    expect(html).toContain('data-state="open"')
  })

  it('spends every answer of a question the server has already judged', () => {
    const judged = readyState({ round: round(), question: question(3), lastAnswer: answerResult({ seq: 3, outcome: 'missed', choice: null }) })
    const html = renderWithState(<BattleScreen />, judged)
    expect(html).not.toContain('data-state="open"')
    expect(html.match(/data-state="spent"/g)).toHaveLength(question(3).choices.length)
  })

  it('draws nothing for a player who is out of the round', () => {
    const out = readyState({ round: round({ fighters: [fighter({ status: 'died' })] }) })
    expect(renderWithState(<BattleScreen />, out)).toBe('')
  })
})
