export type ChromeExtensionStatus = {
  /** True while the Vshu Chrome extension holds a live connection to this app. */
  connected: boolean
  /** Folder the user loads via chrome://extensions -> Load unpacked. */
  folder: string | null
}
