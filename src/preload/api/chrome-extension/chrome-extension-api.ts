import type { ChromeExtensionStatus } from '../../../shared/chrome-extension-types'

export type ChromeExtensionApi = {
  getStatus: () => Promise<ChromeExtensionStatus>
  /** Opens the extension folder, copies its path, and opens Chrome's extensions page. */
  install: () => Promise<ChromeExtensionStatus>
  openFolder: () => Promise<ChromeExtensionStatus>
}
