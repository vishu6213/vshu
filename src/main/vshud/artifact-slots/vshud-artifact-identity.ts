import { createHash } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import {
  VSHUD_MOBILE_WEB_MANIFEST,
  VSHUD_SERVER_TARGET_FILENAME,
  VSHUD_VERSION,
  vshudArtifactFilenames,
  vshudMobileWebAssetFilenames
} from '../../../shared/remote-runtime/vshud-distribution/vshud-artifacts'
import { vshudStandaloneArtifactFilenames } from '../../../shared/remote-runtime/vshud-distribution/vshud-standalone-artifacts'
import { vshudStandaloneExecutable } from '../../../shared/remote-runtime/vshud-distribution/vshud-standalone-executable'
import {
  COMPAT_SERVER_TARGETS,
  SERVER_TARGETS
} from '../../../shared/node-runtime/node-runtime-pin'
import { vshudAgentBrowserNativeName } from '../../../shared/remote-runtime/vshud-distribution/vshud-agent-browser-name'

/** Hash installed bytes in the build's order; a version marker is not proof of delivery. */
export async function readVshudArtifactIdentity(directory: string): Promise<string> {
  const hash = createHash('sha256')
  for (const filename of await listVshudArtifactFilenames(directory)) {
    for await (const chunk of createReadStream(join(directory, filename))) {
      hash.update(chunk)
    }
  }
  return `${VSHUD_VERSION}+${hash.digest('hex').slice(0, 12)}`
}

/** The installed files the artifact identity covers, in the build's order. */
export async function listVshudArtifactFilenames(directory: string): Promise<string[]> {
  const pathExists = (filename: string): Promise<boolean> =>
    access(join(directory, filename)).then(
      () => true,
      () => false
    )
  const standaloneBin = vshudStandaloneExecutable(process.platform)
  if (await pathExists(standaloneBin)) {
    if (
      (await pathExists(VSHUD_SERVER_TARGET_FILENAME)) &&
      (await pathExists(VSHUD_MOBILE_WEB_MANIFEST))
    ) {
      const target = z
        .enum([...SERVER_TARGETS, ...COMPAT_SERVER_TARGETS])
        .parse((await readFile(join(directory, VSHUD_SERVER_TARGET_FILENAME), 'utf8')).trim())
      const platform = target.startsWith('win32-')
        ? 'win32'
        : target.startsWith('darwin-')
          ? 'darwin'
          : 'linux'
      const browser = vshudAgentBrowserNativeName(
        platform,
        target.split('-')[1] ?? '',
        target.endsWith('-musl') ? 'musl' : 'glibc'
      )
      const filenames = vshudStandaloneArtifactFilenames(
        target,
        vshudMobileWebAssetFilenames(
          await readFile(join(directory, VSHUD_MOBILE_WEB_MANIFEST), 'utf8')
        )
      )
      if (await pathExists(browser)) {
        filenames.push(browser)
      }
      return filenames
    }
    const exeSuffix = process.platform === 'win32' ? '.exe' : ''
    const candidates = [
      standaloneBin,
      `bin/vshu-terminal-host${exeSuffix}`,
      `bin/vshu-sidecar${exeSuffix}`
    ]
    const present = await Promise.all(candidates.map(pathExists))
    return candidates.filter((_, index) => present[index])
  }
  const target = z
    .enum([...SERVER_TARGETS, ...COMPAT_SERVER_TARGETS])
    .parse((await readFile(join(directory, VSHUD_SERVER_TARGET_FILENAME), 'utf8')).trim())
  const platform = target.startsWith('win32-')
    ? 'win32'
    : target.startsWith('darwin-')
      ? 'darwin'
      : 'linux'
  const browser = vshudAgentBrowserNativeName(
    platform,
    target.split('-')[1] ?? '',
    target.endsWith('-musl') ? 'musl' : 'glibc'
  )
  const filenames = vshudArtifactFilenames(
    target,
    vshudMobileWebAssetFilenames(await readFile(join(directory, VSHUD_MOBILE_WEB_MANIFEST), 'utf8'))
  )
  if (existsSync(join(directory, browser))) {
    filenames.push(browser)
  }
  return filenames
}
