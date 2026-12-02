import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { VSHUD_LAUNCHER_FILENAME, VSHUD_SERVER_ENTRY_FILENAME } from './vshud-artifacts'
import {
  VSHUD_STANDALONE_POSIX_EXECUTABLE,
  VSHUD_STANDALONE_WINDOWS_EXECUTABLE
} from './vshud-standalone-executable'

export const VSHUD_BUILD_HASH_LENGTH = 16

/** The launcher embeds its server digest, keeping the hash older clients calculate. */
export function hashVshudLauncher(entryPath: string): string {
  const dir = dirname(entryPath)
  const candidates =
    basename(entryPath) === VSHUD_LAUNCHER_FILENAME
      ? [
          join(dir, VSHUD_STANDALONE_POSIX_EXECUTABLE),
          join(dir, VSHUD_STANDALONE_WINDOWS_EXECUTABLE),
          entryPath
        ]
      : [entryPath]
  let entry: string | undefined
  let lastError: unknown
  for (const candidate of candidates) {
    try {
      entry = realpathSync(candidate)
      break
    } catch (error) {
      lastError = error
    }
  }
  if (entry === undefined) {
    throw lastError
  }
  const launcher =
    basename(entry) === VSHUD_SERVER_ENTRY_FILENAME
      ? join(dirname(entry), VSHUD_LAUNCHER_FILENAME)
      : entry
  return createHash('sha256')
    .update(readFileSync(launcher))
    .digest('hex')
    .slice(0, VSHUD_BUILD_HASH_LENGTH)
}
