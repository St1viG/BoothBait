import type { Boss, CombatConfig, RoundConfig, ScoringConfig } from '../../types/index.ts'

/** The bosses the mock offers. The ids match the sprite folders in `public/assets/sprites/bosses/`. */
export const MOCK_BOSSES: Boss[] = [
  { id: 'clion', name: 'CLion' },
  { id: 'rustrover', name: 'RustRover' },
  { id: 'pycharm', name: 'PyCharm' },
  { id: 'intellij-idea', name: 'IntelliJ IDEA' },
  { id: 'webstorm', name: 'WebStorm' },
]

export interface MockPoiSeed {
  id: string
  name: string
  kind: 'booth' | 'spot'
  bossId: string
  hint: string
  mapX: number
  mapY: number
}

/** A scan code in the mock is the POI's id. */
export const MOCK_POIS: MockPoiSeed[] = [
  { id: 'booth', name: 'Our booth', kind: 'booth', bossId: 'clion', hint: 'At the entrance, under the JetBrains sign', mapX: 0.5, mapY: 0.85 },
  { id: 'pycharm-hall', name: 'Main hall', kind: 'spot', bossId: 'pycharm', hint: 'Left of the main stage', mapX: 0.2, mapY: 0.3 },
  { id: 'rust-corner', name: 'Rust corner', kind: 'spot', bossId: 'rustrover', hint: 'Back right corner, by the stairs', mapX: 0.75, mapY: 0.25 },
  { id: 'web-cafe', name: 'Cafe', kind: 'spot', bossId: 'webstorm', hint: 'Next to the coffee counter', mapX: 0.8, mapY: 0.6 },
  { id: 'idea-lab', name: 'Lab', kind: 'spot', bossId: 'intellij-idea', hint: 'First floor, the room with the whiteboards', mapX: 0.15, mapY: 0.7 },
]

/** Other players on the leaderboard, so that the player's rank means something. */
export const MOCK_RIVALS = [
  { id: 'rival-ana', username: 'Ana', score: 240 },
  { id: 'rival-marko', username: 'Marko', score: 120 },
  { id: 'rival-mila', username: 'Mila', score: -30 },
]

export const MOCK_BOT_NAMES = ['Bot Boris', 'Bot Bojana', 'Bot Bane', 'Bot Biljana']

/** The defaults of `DefaultConfig()` in `backend/internal/model/config.go`, as listed in `docs/API.md`. */
export const MOCK_ROUNDS: RoundConfig = {
  joinWindowMs: 15_000,
  questionTimeMs: 8_000,
  cooldownMs: 900_000,
  fightCutoffMs: 180_000,
  flagResetIntervalMs: 7_200_000,
  qrRefreshMs: 10_000,
}

export const MOCK_COMBAT: CombatConfig = {
  playerHealth: 100,
  bossHealth: 130,
  bossHealthByBoss: {},
  correctDamage: 10,
  critTiers: [
    { minStacks: 3, damage: 15 },
    { minStacks: 6, damage: 20 },
  ],
  wrongDamage: 20,
  missedDamage: 10,
  escalationStepMs: 20_000,
  damageGrowthPercent: 25,
  questionsPerDifficulty: 4,
}

export const MOCK_SCORING: ScoringConfig = {
  capturePoints: 100,
  deathPenaltyPoints: 50,
  passivePointsPerMinute: 10,
  passiveFloorPointsPerMinute: 2,
  passiveDecayPoints: 1,
  passiveDecayEveryMs: 300_000,
}

export interface MockQuestion {
  difficulty: 1 | 2 | 3
  prompt: string
  code: string | null
  answer: string
  /** One to three, as in the question files. */
  wrong: string[]
}

export const MOCK_QUESTIONS: MockQuestion[] = [
  {
    difficulty: 1,
    prompt: 'Which keyword declares a read-only variable in Kotlin?',
    code: null,
    answer: 'val',
    wrong: ['var', 'let', 'const'],
  },
  {
    difficulty: 1,
    prompt: 'What does this print?',
    code: 'print(len([1, 2, 3]))',
    answer: '3',
    wrong: ['2', '4', 'Error'],
  },
  {
    difficulty: 1,
    prompt: 'Which shortcut opens Search Everywhere in JetBrains IDEs?',
    code: null,
    answer: 'Double Shift',
    wrong: ['Ctrl+Shift+Q', 'Alt+F12', 'F5'],
  },
  {
    difficulty: 1,
    prompt: 'Which macro prints a line in Rust?',
    code: null,
    answer: 'println!',
    wrong: ['print()', 'echo!', 'log!'],
  },
  {
    difficulty: 1,
    prompt: 'Which header declares std::vector in C++?',
    code: null,
    answer: '<vector>',
    wrong: ['<list>', '<array.h>', '<vec>'],
  },
  {
    difficulty: 2,
    prompt: 'What is s?',
    code: 'let v = vec![1, 2, 3];\nlet s: i32 = v.iter().sum();',
    answer: '6',
    wrong: ['3', '123', 'Compile error'],
  },
  {
    difficulty: 2,
    prompt: 'What does this print?',
    code: 'x = [1, 2, 3]\ny = x\ny.append(4)\nprint(len(x))',
    answer: '4',
    wrong: ['3', '1', 'Error'],
  },
  {
    difficulty: 2,
    prompt: 'What does the Elvis operator ?: do in Kotlin?',
    code: null,
    answer: 'Gives a default when the left side is null',
    wrong: ['Picks one of two branches', 'Calls a method if not null', 'Creates a range'],
  },
  {
    difficulty: 2,
    prompt: 'Which refactoring renames a symbol everywhere it is used?',
    code: null,
    answer: 'Rename (Shift+F6)',
    wrong: ['Inline (Ctrl+Alt+N)', 'Extract method', 'Move (F6)'],
  },
  {
    difficulty: 2,
    prompt: 'What does the Rust borrow checker prevent?',
    code: null,
    answer: 'Dangling references and data races',
    wrong: ['Slow loops', 'Unused imports', 'Integer overflow in release builds'],
  },
  {
    difficulty: 3,
    prompt: 'What is printed?',
    code: 'int a = 5;\nint& b = a;\nb++;\nstd::cout << a;',
    answer: '6',
    wrong: ['5', '1', 'Undefined behaviour'],
  },
  {
    difficulty: 3,
    prompt: 'What is printed?',
    code: 'val xs = listOf(1, 2, 3)\nprintln(xs.map { it * 2 }.sum())',
    answer: '12',
    wrong: ['6', '3', '123'],
  },
  {
    difficulty: 3,
    prompt: 'What does @functools.lru_cache do?',
    code: null,
    answer: 'Remembers results of calls with the same arguments',
    wrong: ['Runs the function in a thread', 'Logs every call', 'Makes the function private'],
  },
  {
    difficulty: 3,
    prompt: 'Which Rust trait gives a value the .clone() method?',
    code: null,
    answer: 'Clone',
    wrong: ['Copy', 'Dup', 'Borrow'],
  },
  {
    difficulty: 3,
    prompt: 'What does Ctrl+Alt+L do by default?',
    code: null,
    answer: 'Reformats the code',
    wrong: ['Runs the file', 'Finds usages', 'Optimizes imports'],
  },
]
