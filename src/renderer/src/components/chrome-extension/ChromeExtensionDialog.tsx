import React from 'react'
import { CheckCircle2, Chrome, FolderOpen, MousePointer2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  markChromeExtensionPromptSeen,
  setChromeExtensionDialogOpen,
  useChromeExtensionDialogOpen
} from './chrome-extension-store'
import { useChromeExtensionStatus } from './use-chrome-extension-status'

const STEPS = [
  'Click “Install extension”. Chrome opens chrome://extensions and copies the folder path to your clipboard.',
  'Turn on Developer mode (top right), click “Load unpacked”, press Ctrl+V, and select the folder.',
  'Done. It connects by itself; you will see Connected here.'
]

export function ChromeExtensionDialog(): React.JSX.Element | null {
  const open = useChromeExtensionDialogOpen()
  const status = useChromeExtensionStatus(open ? 1500 : 60_000)
  const api = window.api.chromeExtension
  if (!api) {
    return null
  }
  const connected = status?.connected === true
  const close = (next: boolean): void => {
    if (!next) {
      markChromeExtensionPromptSeen()
    }
    setChromeExtensionDialogOpen(next)
  }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-md" data-vshu-chrome-extension-dialog="">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MousePointer2 className="size-4" /> Vshu for Chrome
          </DialogTitle>
          <DialogDescription>
            Let Vshu work in your own Chrome (with your logins) and watch every move live: a cursor
            glides, clicks ripple, typing shows as it happens.
          </DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-2 text-[13px] text-muted-foreground">
          {STEPS.map((step, i) => (
            <li key={step} className="flex gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-foreground">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <div
          className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-[13px]"
          data-connected={connected ? 'true' : 'false'}
        >
          {connected ? (
            <CheckCircle2 className="size-4 text-emerald-500" />
          ) : (
            <span className="size-2 animate-pulse rounded-full bg-amber-400" />
          )}
          <span className="font-medium">
            {connected ? 'Connected. Chrome automation is live.' : 'Waiting for the extension…'}
          </span>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void api.openFolder()
              toast.success('Extension folder path copied')
            }}
          >
            <FolderOpen className="size-3.5" /> Open folder
          </Button>
          <Button
            size="sm"
            onClick={() => {
              void api.install()
              toast.success('Folder path copied — press Ctrl+V in Load unpacked')
            }}
          >
            <Chrome className="size-3.5" /> {connected ? 'Reinstall' : 'Install extension'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
