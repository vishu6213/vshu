import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type ChromeBridgeInfo = {
  port: number
  token: string
  extensionDir?: string
}

export function chromeBridgeInfoPath(): string {
  return path.join(os.homedir(), '.vshu', 'chrome-bridge.json')
}

export function createChromeBridgeToken(): string {
  return randomBytes(24).toString('hex')
}

export function readChromeBridgeInfo(): ChromeBridgeInfo | null {
  try {
    const parsed = JSON.parse(
      fs.readFileSync(chromeBridgeInfoPath(), 'utf8')
    ) as Partial<ChromeBridgeInfo>
    if (typeof parsed.port !== 'number' || typeof parsed.token !== 'string') {
      return null
    }
    return {
      port: parsed.port,
      token: parsed.token,
      extensionDir: typeof parsed.extensionDir === 'string' ? parsed.extensionDir : undefined
    }
  } catch {
    return null
  }
}

/** The token lives in a user-only file so local web pages (which cannot read files) can never drive Chrome. */
export function writeChromeBridgeInfo(info: ChromeBridgeInfo): void {
  const file = chromeBridgeInfoPath()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(info), { mode: 0o600 })
}
