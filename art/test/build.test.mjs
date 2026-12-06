import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { frame, tempDir, writeFrame } from './helpers.mjs'

const BUILD = fileURLToPath(new URL('../build.mjs', import.meta.url))

function run(frames, out) {
  return spawnSync(process.execPath, [BUILD, '--frames', frames, '--out', out], { encoding: 'utf8' })
}

test('the build script packs real frames and says what is still a placeholder', (t) => {
  const frames = tempDir(t)
  const out = tempDir(t)
  writeFrame(frames, 'rustrover/idle-0.png', frame(1024, 1024))

  const result = run(frames, out)

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /bosses\/rustrover {2}\(placeholder for attack, hurt, death\)/)
  const data = JSON.parse(readFileSync(join(out, 'bosses/rustrover/sheet.json')))
  assert.equal(data.frameWidth, 256)
  assert.deepEqual(data.animations.idle, { row: 0, frames: 1, fps: 6, loop: true, placeholder: false })
})

test('the build script writes nothing when a frame is wrong', (t) => {
  const frames = tempDir(t)
  const out = join(tempDir(t), 'sprites')
  writeFrame(frames, 'clion/idle-0.png', frame(8, 8))
  writeFrame(frames, 'red/jump-0.png', frame(8, 8))

  const result = run(frames, out)

  assert.equal(result.status, 1)
  assert.match(result.stderr, /red\/jump-0\.png: unknown animation "jump"/)
  assert.equal(existsSync(out), false)
})
