import type { ChromeExtensionStatus } from '../../../shared/chrome-extension-types'

export type ChromeExtensionApi = {
  getStatus: () => Promise<ChromeExtensionStatus>
  /** Opens the extension folder and Chrome's extensions page. */
  install: () => Promise<ChromeExtensionStatus>
  openFolder: () => Promise<ChromeExtensionStatus>
}
