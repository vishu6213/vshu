import {
  VSHU_ACCOUNT_APPROVE_IN_BROWSER_RUNTIME_CAPABILITY,
  VSHU_ACCOUNT_SERVER_SIGN_IN_RUNTIME_CAPABILITY
} from '../../shared/vshu-account-runtime-capabilities'
import type { VshuServerSignIn } from './vshu-server-sign-in'

export type VshuServerSignInSource = VshuServerSignIn | (() => Promise<VshuServerSignIn>)

let installedSource: VshuServerSignInSource | null = null
let resolvedInstance: VshuServerSignIn | null = null
let loadingPromise: Promise<VshuServerSignIn | null> | null = null
let generation = 0

/** One account per host process; the runtime advertises the capability only once installed. */
export function installVshuServerSignIn(server: VshuServerSignInSource | null): void {
  generation += 1
  resolvedInstance?.dispose()
  resolvedInstance = typeof server === 'function' ? null : server
  installedSource = server
  loadingPromise = null
}

export function getVshuServerSignIn(): VshuServerSignIn | null {
  return resolvedInstance
}

export function resolveVshuServerSignIn(): Promise<VshuServerSignIn | null> {
  if (resolvedInstance) {
    return Promise.resolve(resolvedInstance)
  }
  const source = installedSource
  if (!source) {
    return Promise.resolve(null)
  }
  if (typeof source !== 'function') {
    resolvedInstance = source
    return Promise.resolve(source)
  }
  if (!loadingPromise) {
    const loadGeneration = generation
    const loading = source()
      .then((instance) => {
        if (generation !== loadGeneration) {
          instance.dispose()
          return resolvedInstance
        }
        resolvedInstance = instance
        return instance
      })
      .catch((error) => {
        if (loadingPromise === loading) {
          loadingPromise = null
        }
        throw error
      })
    loadingPromise = loading
  }
  return loadingPromise
}

export function hasVshuServerSignInInstalled(): boolean {
  return installedSource !== null
}

/** Only a host that installed its account sign-in can be signed in by a client. */
export function vshuAccountRuntimeCapabilities(): string[] {
  return installedSource
    ? [
        VSHU_ACCOUNT_SERVER_SIGN_IN_RUNTIME_CAPABILITY,
        VSHU_ACCOUNT_APPROVE_IN_BROWSER_RUNTIME_CAPABILITY
      ]
    : []
}
