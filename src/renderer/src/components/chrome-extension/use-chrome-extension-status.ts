import { useEffect, useState } from 'react'
import type { ChromeExtensionStatus } from '../../../../shared/chrome-extension-types'

export function useChromeExtensionStatus(pollMs: number): ChromeExtensionStatus | null {
  const [status, setStatus] = useState<ChromeExtensionStatus | null>(null)
  useEffect(() => {
    const api = window.api.chromeExtension
    if (!api) {
      return undefined
    }
    let alive = true
    const tick = (): void => {
      void api
        .getStatus()
        .then((next) => alive && setStatus(next))
        .catch(() => undefined)
    }
    tick()
    const id = window.setInterval(tick, pollMs)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [pollMs])
  return status
}
