/**
 * Short sound effects. Most are recorded clips (CC0, see `public/assets/audio/CREDITS.md`) that load
 * after the first tap; the rest, and every clip that is not loaded yet or failed to load, are made
 * with the Web Audio API, so a sound is never missing.
 *
 * Phones refuse to make sound before the player has touched the page, so the audio context is
 * made inside the first tap or key press and not before. Anything asked for earlier is dropped,
 * and so is everything where the browser has no `AudioContext`. The setting is saved as `bb.sound`.
 * Sound never carries information that is not also on the screen.
 */

export type SoundName = 'correct' | 'wrong' | 'crit' | 'bossHit' | 'death' | 'victory' | 'tick' | 'start' | 'spit'

/** A pitched beep: `from` Hz, sliding to `to` Hz if given. Times are seconds after the start. */
interface Tone {
  at: number
  duration: number
  from: number
  to?: number
  type: OscillatorType
  volume: number
}

/** A burst of noise, for impacts. */
interface Noise {
  at: number
  duration: number
  volume: number
}

interface Voice {
  tones: Tone[]
  noises?: Noise[]
}

const NOTE = { c5: 523.25, e5: 659.25, g5: 783.99, a5: 880, c6: 1046.5, e6: 1318.5 }

const VOICES: Record<SoundName, Voice> = {
  correct: {
    tones: [
      { at: 0, duration: 0.09, from: NOTE.e5, type: 'square', volume: 0.5 },
      { at: 0.08, duration: 0.14, from: NOTE.a5, type: 'square', volume: 0.5 },
    ],
  },
  wrong: {
    tones: [
      { at: 0, duration: 0.28, from: 220, to: 110, type: 'sawtooth', volume: 0.6 },
      { at: 0.04, duration: 0.24, from: 207, to: 98, type: 'square', volume: 0.3 },
    ],
  },
  crit: {
    tones: [
      { at: 0, duration: 0.07, from: NOTE.c5, type: 'square', volume: 0.5 },
      { at: 0.06, duration: 0.07, from: NOTE.e5, type: 'square', volume: 0.5 },
      { at: 0.12, duration: 0.07, from: NOTE.g5, type: 'square', volume: 0.5 },
      { at: 0.18, duration: 0.22, from: NOTE.e6, type: 'triangle', volume: 0.7 },
    ],
    noises: [{ at: 0.18, duration: 0.08, volume: 0.4 }],
  },
  bossHit: {
    tones: [{ at: 0, duration: 0.16, from: 170, to: 55, type: 'sine', volume: 0.9 }],
    noises: [{ at: 0, duration: 0.07, volume: 0.5 }],
  },
  death: {
    tones: [
      { at: 0, duration: 0.8, from: 392, to: 70, type: 'sawtooth', volume: 0.5 },
      { at: 0.05, duration: 0.7, from: 311, to: 55, type: 'square', volume: 0.3 },
    ],
  },
  victory: {
    tones: [
      { at: 0, duration: 0.12, from: NOTE.c5, type: 'square', volume: 0.5 },
      { at: 0.12, duration: 0.12, from: NOTE.e5, type: 'square', volume: 0.5 },
      { at: 0.24, duration: 0.12, from: NOTE.g5, type: 'square', volume: 0.5 },
      { at: 0.36, duration: 0.45, from: NOTE.c6, type: 'triangle', volume: 0.8 },
    ],
  },
  start: {
    tones: [
      { at: 0, duration: 0.35, from: 196, type: 'triangle', volume: 0.4 },
      { at: 0.3, duration: 0.5, from: 261.6, type: 'triangle', volume: 0.45 },
    ],
  },
  tick: {
    tones: [{ at: 0, duration: 0.05, from: NOTE.a5, type: 'sine', volume: 0.6 }],
  },
  // The cobra's spit: a long rattling "hawk" in the throat, then the wet "tuah" that lands.
  spit: {
    tones: [
      { at: 0, duration: 0.4, from: 90, to: 150, type: 'sawtooth', volume: 0.45 },
      { at: 0.08, duration: 0.3, from: 70, to: 120, type: 'square', volume: 0.25 },
      { at: 0.46, duration: 0.14, from: 700, to: 140, type: 'sine', volume: 0.7 },
    ],
    noises: [
      { at: 0, duration: 0.4, volume: 0.3 },
      { at: 0.46, duration: 0.12, volume: 0.7 },
    ],
  },
}

/** The recorded clips of a sound, under `/assets/audio/sfx/`; one is picked at random each time. */
export const SAMPLE_FILES: Partial<Record<SoundName, string[]>> = {
  correct: ['correct'],
  crit: ['crit'],
  bossHit: ['hit-1', 'hit-2', 'hit-3'],
  wrong: ['attack-1', 'attack-2', 'attack-3'],
  death: ['defeat'],
  victory: ['clear'],
  tick: ['click'],
  start: ['door'],
}

/** How loud a clip is next to the made sounds. The clips are all normalised to the same peak, so quiet ones (a click) are turned down. */
const SAMPLE_GAIN: Partial<Record<SoundName, number>> = { tick: 0.5, correct: 0.5, wrong: 1.4 }

export const SAMPLE_BASE = '/assets/audio/sfx/'

/** The loudness of everything, low: this is a phone held in a crowded hall. */
const MASTER_VOLUME = 0.18

/** The same sound is not started twice within this time, so a burst of events is not a screech. */
const MIN_GAP_SECONDS = 0.05

export const SOUND_KEY = 'bb.sound'

/** Background music, looped in the player app (see `public/assets/audio/CREDITS.md`). */
export const MUSIC_FILE = '/assets/audio/music/karma.mp3'

/** The music sits well under the effects: it goes through the master volume and is turned down again here. */
const MUSIC_GAIN = 0.3

type AudioContextConstructor = typeof AudioContext

function audioConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null
  const withPrefix = window as typeof window & { webkitAudioContext?: AudioContextConstructor }
  return window.AudioContext ?? withPrefix.webkitAudioContext ?? null
}

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === 'off'
  } catch {
    return false
  }
}

let muted = typeof window === 'undefined' ? false : readMuted()
let touched = false
let context: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
const lastStarted = new Map<SoundName, number>()
const samples = new Map<SoundName, AudioBuffer[]>()
let samplesRequested = false
const listeners = new Set<() => void>()
let musicWanted = false
let music: HTMLAudioElement | null = null

/** Makes the audio context. Only called from a gesture, or after one. */
function ensureContext(): AudioContext | null {
  if (context) return context
  const Context = audioConstructor()
  if (!Context) return null
  try {
    context = new Context()
    master = context.createGain()
    master.gain.value = MASTER_VOLUME
    master.connect(context.destination)
  } catch {
    context = null
    master = null
  }
  return context
}

/** Fetches and decodes the clips once, in the background. A clip that fails stays on its made sound. */
function loadSamples(ready: AudioContext): void {
  if (samplesRequested || typeof fetch === 'undefined') return
  samplesRequested = true
  for (const [name, files] of Object.entries(SAMPLE_FILES) as [SoundName, string[]][]) {
    for (const file of files) {
      fetch(`${SAMPLE_BASE}${file}.wav`)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
        .then((bytes) => ready.decodeAudioData(bytes))
        .then((buffer) => samples.set(name, [...(samples.get(name) ?? []), buffer]))
        .catch(() => {})
    }
  }
}

function wake(): AudioContext | null {
  const ready = ensureContext()
  // A phone suspends the context when the page is hidden or a call comes in.
  if (ready && ready.state !== 'running') ready.resume().catch(() => {})
  if (ready) loadSamples(ready)
  return ready
}

/** Every gesture counts, not only the first: a phone may suspend the context again, and only a gesture can wake it. */
function onGesture(): void {
  touched = true
  if (!muted) wake()
  syncMusic()
}

/** Plays the music while it is wanted, sound is on, the page was touched and is visible; pauses it otherwise. */
function syncMusic(): void {
  try {
    const hidden = typeof document !== 'undefined' && document.hidden
    if (!musicWanted || muted || !touched || hidden) {
      music?.pause()
      return
    }
    const ready = wake()
    if (!ready || !master) return
    if (!music) {
      // Through Web Audio, not the element's own volume, which iPhones ignore.
      music = new Audio(MUSIC_FILE)
      music.loop = true
      const gain = ready.createGain()
      gain.gain.value = MUSIC_GAIN
      ready.createMediaElementSource(music).connect(gain)
      gain.connect(master)
    }
    if (music.paused) music.play().catch(() => {})
  } catch {
    // Music is a bonus too.
  }
}

/** Asks for the background music. It starts at the first tap, and follows the sound setting. */
export function startMusic(): void {
  musicWanted = true
  syncMusic()
}

const GESTURES = ['pointerdown', 'touchend', 'keydown', 'click'] as const

if (typeof document !== 'undefined') {
  for (const type of GESTURES) document.addEventListener(type, onGesture, { capture: true, passive: true })
  document.addEventListener('visibilitychange', syncMusic)
}

function noiseBuffer(ready: AudioContext): AudioBuffer {
  if (noise) return noise
  const length = Math.floor(ready.sampleRate * 0.2)
  noise = ready.createBuffer(1, length, ready.sampleRate)
  const data = noise.getChannelData(0)
  for (let index = 0; index < length; index++) data[index] = Math.random() * 2 - 1
  return noise
}

/** Fades a source in and out so it does not click, and plays it. */
function envelope(ready: AudioContext, output: GainNode, source: AudioScheduledSourceNode, start: number, duration: number, volume: number): void {
  const gain = ready.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(volume, start + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(gain)
  gain.connect(output)
  source.start(start)
  source.stop(start + duration + 0.02)
}

/** Plays a sound now, if the player has touched the page and has not muted. Never throws. */
export function playSound(name: SoundName): void {
  if (muted || !touched) return
  if (typeof document !== 'undefined' && document.hidden) return
  try {
    const ready = wake()
    if (!ready || !master) return
    const now = ready.currentTime
    const previous = lastStarted.get(name)
    if (previous !== undefined && now - previous < MIN_GAP_SECONDS) return
    lastStarted.set(name, now)

    const clips = samples.get(name)
    if (clips?.length) {
      const source = ready.createBufferSource()
      source.buffer = clips[Math.floor(Math.random() * clips.length)]
      const gain = ready.createGain()
      gain.gain.value = SAMPLE_GAIN[name] ?? 1
      source.connect(gain)
      gain.connect(master)
      source.start(now)
      return
    }

    const voice = VOICES[name]
    for (const tone of voice.tones) {
      const oscillator = ready.createOscillator()
      oscillator.type = tone.type
      const start = now + tone.at
      oscillator.frequency.setValueAtTime(tone.from, start)
      if (tone.to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(tone.to, start + tone.duration)
      envelope(ready, master, oscillator, start, tone.duration, tone.volume)
    }
    for (const burst of voice.noises ?? []) {
      const source = ready.createBufferSource()
      source.buffer = noiseBuffer(ready)
      envelope(ready, master, source, now + burst.at, burst.duration, burst.volume)
    }
  } catch {
    // Sound is a bonus: a browser that fails here just stays quiet.
  }
}

export function isMuted(): boolean {
  return muted
}

/** Whether this browser can make sound at all. A toggle is pointless where it cannot. */
export function soundSupported(): boolean {
  return audioConstructor() !== null
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Turns sound off or on, and remembers it. Turning it on is a tap, so it also wakes the audio. */
export function setMuted(next: boolean): void {
  if (next === muted) return
  muted = next
  try {
    window.localStorage.setItem(SOUND_KEY, next ? 'off' : 'on')
  } catch {
    // Not saved: the choice holds until the page closes.
  }
  if (!next) {
    touched = true
    wake()
    playSound('tick')
  }
  syncMusic()
  for (const listener of listeners) listener()
}
