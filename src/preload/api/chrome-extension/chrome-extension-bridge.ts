import { ipcRenderer } from 'electron'
import type { ChromeExtensionApi } from './chrome-extension-api'

export const chromeExtensionApi: ChromeExtensionApi = {
  getStatus: () => ipcRenderer.invoke('chromeExtension:status'),
  install: () => ipcRenderer.invoke('chromeExtension:install'),
  openFolder: () => ipcRenderer.invoke('chromeExtension:openFolder')
}
