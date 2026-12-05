import { clipboard, ipcMain, shell } from 'electron'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { ChromeExtensionBridge } from '../../shared/chrome-extension/chrome-extension-bridge'
import type { ChromeExtensionStatus } from '../../shared/chrome-extension-types'

function findWindowsChromeExe(): string | null {
  const candidates = [
    process.env.PROGRAMFILES
      ? path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : '',
    process.env['PROGRAMFILES(X86)']
      ? path.join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe')
      : '',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : ''
  ]
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

function openChromeExtensionsPage(): void {
  const url = 'chrome://extensions'
  const run = (cmd: string, args: string[]): void => {
    try {
      const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
      // Prevent unhandled async 'error' event if Chrome is not installed on PATH.
      child.on('error', () => {})
      child.unref()
    } catch {
      // Chrome may not be installed; the folder still opens so the user can load it elsewhere.
    }
  }
  if (process.platform === 'win32') {
    const chromeExe = findWindowsChromeExe()
    if (chromeExe) {
      run(chromeExe, [url])
      return
    }
    run('cmd', ['/c', 'start', '', 'chrome', url])
  } else if (process.platform === 'darwin') {
    run('open', ['-a', 'Google Chrome', url])
  } else {
    run('google-chrome', [url])
  }
}

export function registerChromeExtensionIpc(
  bridge: ChromeExtensionBridge,
  dir: string | null
): void {
  const status = (): ChromeExtensionStatus => ({
    connected: bridge.isExtensionConnected(),
    folder: dir
  })
  ipcMain.handle('chromeExtension:status', status)
  ipcMain.handle('chromeExtension:install', async () => {
    if (dir) {
      clipboard.writeText(dir)
      await shell.openPath(dir)
    }
    openChromeExtensionsPage()
    return status()
  })
  ipcMain.handle('chromeExtension:openFolder', async () => {
    if (dir) {
      clipboard.writeText(dir)
      await shell.openPath(dir)
    }
    return status()
  })
}
