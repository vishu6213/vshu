import React from 'react'
import { MousePointer2 } from 'lucide-react'
import { ChromeExtensionDialog } from './ChromeExtensionDialog'
import {
  hasSeenChromeExtensionPrompt,
  setChromeExtensionDialogOpen
} from './chrome-extension-store'
import { useChromeExtensionStatus } from './use-chrome-extension-status'

export function ChromeExtensionSidebarEntry(): React.JSX.Element | null {
  const status = useChromeExtensionStatus(5000)
  const supported = Boolean(window.api.chromeExtension)
  React.useEffect(() => {
    if (!supported || hasSeenChromeExtensionPrompt()) {
      return undefined
    }
    // First launch: offer the extension once, after the shell has settled.
    const id = window.setTimeout(() => {
      if (!hasSeenChromeExtensionPrompt()) {
        setChromeExtensionDialogOpen(true)
      }
    }, 3000)
    return () => window.clearTimeout(id)
  }, [supported])
  if (!supported) {
    return null
  }
  const connected = status?.connected === true
  return (
    <>
      <button
        type="button"
        data-vshu-chrome-extension-entry=""
        onClick={() => setChromeExtensionDialogOpen(true)}
        className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium tracking-tight text-worktree-sidebar-foreground/80 transition-colors hover:bg-worktree-sidebar-foreground/8"
      >
        <MousePointer2 className="size-4 shrink-0 opacity-70" strokeWidth={1.75} />
        <span className="flex-1">Chrome extension</span>
        <span
          className={`size-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400/70'}`}
          title={connected ? 'Connected' : 'Not connected'}
        />
      </button>
      <ChromeExtensionDialog />
    </>
  )
}
