import { useSyncExternalStore } from 'react'

const SEEN_KEY = 'vshu.chromeExtension.promptSeen'
let open = false
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((fn) => fn())
}

export function setChromeExtensionDialogOpen(next: boolean): void {
  open = next
  emit()
}

export function useChromeExtensionDialogOpen(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => open
  )
}

export function hasSeenChromeExtensionPrompt(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return true
  }
}

export function markChromeExtensionPromptSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    // Private storage can throw; the prompt then simply shows again next launch.
  }
}
