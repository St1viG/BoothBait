import { pickIndex } from './bosses.ts'

/** The moments a boss speaks at. */
export type TauntKind = 'start' | 'miss' | 'playerLow' | 'bossLow' | 'spit'

/** A boss with two heads has them speak in turn: which side of the boss area the bubble stands on. */
export type Side = 'left' | 'right'

/** What a boss says, and for the twin dragons also which of them says it. */
export interface Line {
  text: string
  side?: Side
}

/** `spit` is only for a boss that spits: the line it shouts as it does. */
type Pool = Record<Exclude<TauntKind, 'spit'>, (string | Line)[]> & { spit?: (string | Line)[] }

/** The left dragon of the twins, the orange one that breathes fire. */
const fire = (text: string): Line => ({ text, side: 'left' })
/** The right dragon of the twins, the purple one that throws lightning. */
const storm = (text: string): Line => ({ text, side: 'right' })

/**
 * What each boss says, in its own voice and its own language. A line has to fit the medium
 * bubble: 80 characters at most, and a line of 34 or fewer gets the small one.
 */
const POOLS: Record<string, Pool> = {
  // The three headed lion: C++, pointers, memory, CMake.
  clion: {
    start: [
      'Three heads. One fight. Do not dereference a null pointer, kitten.',
      'I roar in C++, and I never forget to free my memory!',
      'My CMake build is slow, but my claws are fast.',
      'Left head hungry. Right head hungry. Centre head... also hungry.',
    ],
    miss: [
      'Segmentation fault! That is YOUR core, not mine.',
      'Undefined behaviour, just like that answer.',
      'Wrong! Even my left head knew that one.',
      'Roar! Another leak in your knowledge.',
      'Compile error: brain not found.',
      'You missed! My tail has better aim.',
      'Off by one. Off by two. Off by LION.',
      'Did you forget a semicolon in your head?',
    ],
    playerLow: [
      'One more mistake and you are a core dump.',
      'I smell a stack overflow. Yours.',
      'Your health is dangling like a raw pointer.',
      'Segfault incoming, little one!',
    ],
    bossLow: [
      'My heads... they are all throwing exceptions!',
      'Impossible! I was compiled with -O3!',
      'Break my build if you must, but never my roar!',
      'Left head down. Right head down. Centre head STILL HUNGRY.',
    ],
  },
  // The cobra: Python, hissing, indentation.
  pycharm: {
    start: [
      'Sssso. Another challenger. Mind your indentation.',
      'Sssso... import danger. Welcome to my coil.',
      'I am not a bug, I am a feature. A venomous one.',
      'Ssss! Let us see if you can keep up with my loops.',
    ],
    miss: [
      'Ssss... IndentationError. In your brain.',
      'TypeError: expected an answer, got nonsense.',
      'Wrong! Even a list comprehension would know.',
      'Sssso close. Not even close.',
      'AttributeError: you have no skill. Ssss.',
      'ZeroDivisionError: your hope, divided by me.',
      'I bite. It is in my docstring.',
      'Hiss! Did you forget to import knowledge?',
    ],
    playerLow: [
      'One more bite and you raise SystemExit.',
      'Your health is shrinking like a sliced list. Ssss.',
      'Ssss. You are running out of try blocks.',
      'Your life bar is almost None. Ssss.',
    ],
    bossLow: [
      'Ssss... you are slicing me down to size!',
      'I will not go quietly. I will raise an exception!',
      'My venom... returned None?!',
      'Impossible! My scales were type checked!',
    ],
    spit: ['HAWK TUAH!'],
  },
  // The Storm Wizard: JavaScript, thunder, promises, node_modules.
  webstorm: {
    start: [
      'Behold the storm! I run on Node, and on thunder!',
      'Mortal! My node_modules is heavier than your hopes.',
      'Await your doom, and I do mean await.',
      'The clouds gather. The callbacks queue. You are next.',
    ],
    miss: [
      'undefined! Just like your answer.',
      'NaN! Not A Number, Not A Chance.',
      'Thunder! Your promise was rejected.',
      'Wrong! Even console.log laughs at you.',
      'A bolt from the blue, and a miss from you!',
      'TypeError: your answer is not a function.',
      'One is not "1"! Triple equals, fool!',
      'Callback hell awaits the slow and the wrong.',
    ],
    playerLow: [
      'One more strike and you are garbage collected!',
      'Your life flickers like a dev server on slow Wi-Fi.',
      'Soon you will throw your last exception.',
      'I smell a memory leak. It is your health!',
    ],
    bossLow: [
      'My clouds... they are being tree shaken!',
      'Impossible! My code was minified and unbeatable!',
      'The storm weakens, but npm install never ends.',
      'You shall not pass a code review so easily!',
    ],
  },
  // The twin dragons: Java, verbosity, refactoring, the IDE itself. They say "we", and each speaks
  // from its own side: the fire dragon on the left, the storm dragon on the right.
  'intellij-idea': {
    start: [
      fire('We are two dragons, one IDE. We refactor mortals!'),
      storm('Prepare to be indexed. It will take a while.'),
      fire('Fire from me, lightning from my twin!'),
      storm('We never throw errors. We only catch you.'),
    ],
    miss: [
      fire('NullPointerException! Your answer was null.'),
      storm('Wrong! Our AbstractSingletonProxyFactoryBean disapproves.'),
      fire('Not compiled. Not even close. Roar!'),
      storm('ClassCastException: you cast a wrong answer.'),
      fire('Two dragons, zero mercy, one missed answer.'),
      storm('Missed! Do you need a quick fix? Alt+Enter!'),
      fire('Unreachable code: your brain after that answer.'),
      storm('That answer needs a refactor.'),
    ],
    playerLow: [
      fire('One more hit and your build FAILS.'),
      storm('Your hearts are almost out of heap space.'),
      fire('We smell a finally block. Your last.'),
      storm('Soon, only a stack trace will remain of you.'),
    ],
    bossLow: [
      fire('Our indexes... they are being invalidated!'),
      storm('Together we fall? No! Invalidate caches and restart!'),
      fire('You dare cast us out of scope?!'),
      storm('Fire fades. Lightning flickers. We shall return!'),
    ],
  },
}

/** For a boss with no voice of its own yet. */
const GENERIC: Pool = {
  start: ['A challenger approaches. Show me what you know!', 'Welcome, brave coder. Your quiz begins now.'],
  miss: ['Wrong! Better luck next time.', 'Not quite. Try again!', 'Missed it!'],
  playerLow: ['You are running low. Careful now!', 'One more slip and it is over!'],
  bossLow: ['I am weakening... but I am not beaten yet!', 'Impressive. But I am still standing!'],
  spit: ['Ptooey!'],
}

const asLine = (line: string | Line): Line => (typeof line === 'string' ? { text: line } : line)

const poolFor = (bossId: string, kind: TauntKind) => (POOLS[bossId] ?? GENERIC)[kind] ?? GENERIC[kind] ?? []

/** The lines a boss has for one moment. */
export function taunts(bossId: string, kind: TauntKind): readonly string[] {
  return poolFor(bossId, kind).map((line) => asLine(line).text)
}

/**
 * One of them, picked by `key` so that it stays the same however often the screen redraws. With a
 * `speaker`, only the lines said from that side are kept, if the boss has any.
 */
export function lineFor(bossId: string, kind: TauntKind, key: string, speaker?: Side): Line {
  const all = poolFor(bossId, kind).map(asLine)
  const own = speaker ? all.filter((line) => line.side === speaker) : []
  const lines = own.length > 0 ? own : all
  return lines[pickIndex(`${key}:${kind}`, lines.length)]!
}

export function tauntFor(bossId: string, kind: TauntKind, key: string): string {
  return lineFor(bossId, kind, key).text
}

/** Which side each line of a boss is said from, `null` for a boss that speaks from either. */
export function speakers(bossId: string, kind: TauntKind): readonly (Side | null)[] {
  return poolFor(bossId, kind).map((line) => asLine(line).side ?? null)
}

/** The bosses with a voice of their own. */
export const VOICED_BOSSES = Object.keys(POOLS)
