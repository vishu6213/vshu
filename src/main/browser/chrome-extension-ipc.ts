import { ipcMain, shell } from 'electron'
import { spawn } from 'node:child_process'
import type { ChromeExtensionBridge } from '../../shared/chrome-extension/chrome-extension-bridge'
import type { ChromeExtensionStatus } from '../../shared/chrome-extension-types'

function openChromeExtensionsPage(): void {
  const url = 'chrome://extensions'
  const run = (cmd: string, args: string[]): void => {
    try {
      spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref()
    } catch {
      // Chrome may not be installed; the folder still opens so the user can load it elsewhere.
    }
  }
  if (process.platform === 'win32') {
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
      await shell.openPath(dir)
    }
    openChromeExtensionsPage()
    return status()
  })
  ipcMain.handle('chromeExtension:openFolder', async () => {
    if (dir) {
      await shell.openPath(dir)
    }
    return status()
  })
}
