import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/** Builds the Go server once, into a temporary folder that `global-teardown.ts` removes. */
export default function globalSetup(): void {
  const dir = mkdtempSync(join(tmpdir(), 'bb-real-bin-'))
  const binary = join(dir, process.platform === 'win32' ? 'boothbait-server.exe' : 'boothbait-server')
  const backend = resolve(import.meta.dirname, '../../backend')
  execFileSync('go', ['build', '-o', binary, './cmd/server'], { cwd: backend, stdio: 'inherit' })
  // The workers start after this and inherit it.
  process.env.BB_REAL_SERVER_BIN = binary
  process.env.BB_REAL_BIN_DIR = dir
}
