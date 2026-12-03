import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Where the unpacked extension lives for the user to load in chrome://extensions (stable across updates). */
export function installedChromeExtensionDir(): string {
  return path.join(os.homedir(), '.vshu', 'chrome-extension')
}

function bundledExtensionSources(appPath: string): string[] {
  const resources = process.resourcesPath
  return [
    resources ? path.join(resources, 'chrome-extension') : '',
    path.join(appPath, 'chrome-extension')
  ].filter(Boolean)
}

/** Copies the bundled extension to the stable folder; returns that folder, or null when none is bundled. */
export function installChromeExtensionFiles(appPath: string): string | null {
  const source = bundledExtensionSources(appPath).find((dir) =>
    fs.existsSync(path.join(dir, 'manifest.json'))
  )
  if (!source) {
    return null
  }
  const target = installedChromeExtensionDir()
  // Overwrite in place (no delete) so a Chrome that has this folder loaded never sees it vanish.
  fs.cpSync(source, target, { recursive: true, force: true })
  return target
}
