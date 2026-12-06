import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MUSIC_FILE, SAMPLE_BASE, SAMPLE_FILES } from './sound.ts'

describe('recorded clips', () => {
  const files = Object.values(SAMPLE_FILES).flat()

  it('are all in public/assets/audio/sfx and are WAV files', () => {
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const path = resolve(__dirname, '../../public', `.${SAMPLE_BASE}${file}.wav`)
      expect(existsSync(path), `${file}.wav is missing`).toBe(true)
      expect(readFileSync(path).subarray(0, 4).toString('latin1')).toBe('RIFF')
    }
  })

  it('are each listed in the credits', () => {
    const credits = readFileSync(resolve(__dirname, '../../public/assets/audio/CREDITS.md'), 'utf8')
    for (const file of files) expect(credits, `${file} has no credit`).toContain(`\`${file}.wav\``)
  })
})

describe('music', () => {
  it('is an MP3 in public/assets/audio/music, and is credited', () => {
    const path = resolve(__dirname, '../../public', `.${MUSIC_FILE}`)
    expect(existsSync(path)).toBe(true)
    const head = readFileSync(path).subarray(0, 3)
    expect(head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)).toBe(true)
    const credits = readFileSync(resolve(__dirname, '../../public/assets/audio/CREDITS.md'), 'utf8')
    expect(credits).toContain(MUSIC_FILE.replace('/assets/audio/', ''))
  })
})
