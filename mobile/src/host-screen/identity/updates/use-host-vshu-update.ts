import { useCallback, useSyncExternalStore } from 'react'
import {
  readHostVshuUpdateState,
  subscribeHostVshuUpdate,
  subscribeHostVshuUpdates,
  type HostVshuUpdate
} from './host-vshu-update'

/** The version a restart the phone asked for is heading to, while the computer is away. */
export function useHostVshuRestartingTo(key: string): string | null {
  const restartingTo = (): string | null => {
    const entry = readHostVshuUpdateState(key).entry
    return entry?.phase === 'restarting' ? entry.targetVersion : null
  }
  return useSyncExternalStore(useKeySubscription(key), restartingTo, restartingTo)
}

/** The keys among these whose update passes `due`, joined by newlines: a string, so only a change in
 *  that set re-renders. */
export function useDueHostVshuUpdateKeys(
  keys: readonly string[],
  due: (update: HostVshuUpdate) => boolean
): string {
  const dueKeys = (): string => keys.filter((key) => due(readHostVshuUpdateState(key))).join('\n')
  return useSyncExternalStore(subscribeHostVshuUpdates, dueKeys, dueKeys)
}

export function useHostVshuUpdate(key: string): HostVshuUpdate {
  const snapshot = (): HostVshuUpdate => readHostVshuUpdateState(key)
  return useSyncExternalStore(useKeySubscription(key), snapshot, snapshot)
}

function useKeySubscription(key: string): (listener: () => void) => () => void {
  return useCallback((listener: () => void) => subscribeHostVshuUpdate(key, listener), [key])
}
