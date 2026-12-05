import { rmSync } from 'node:fs'

export default function globalTeardown(): void {
  const dir = process.env.BB_REAL_BIN_DIR
  if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
