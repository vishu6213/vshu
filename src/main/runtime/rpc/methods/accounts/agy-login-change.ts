// What a change of agy's own login on this host invalidates: the model lists taken with it and
// the checks that vouched for it.

import { join } from 'node:path'
import type { VshuRuntimeService } from '../../../vshu-runtime'
import { antigravityAgyVshuAccountHome } from '../../../../antigravity/antigravity-agy-vshu-home'
import { ANTIGRAVITY_CHAT_HOME_FOLDER } from '../../../../antigravity/antigravity-chat-home'
import { agentModelCatalogFingerprint } from '../../../../native-chat/agent-model-catalog/agent-model-catalog-fingerprint'
import { agentModelCatalogStore } from '../../../../native-chat/agent-model-catalog/agent-model-catalog-store'
import { getProfileUserDataPath } from '../../../../vshu-profiles/profile-storage-paths'
import {
  noteAgyLoginChanged,
  noteAntigravityAgySignedIn,
  savedChatAuthUsesAgyLogin
} from '../../../../antigravity/antigravity-chat-route'
import {
  antigravityHostCatalogFingerprints,
  forgetAntigravityHostAcpChecks
} from '../../../../antigravity/antigravity-host-acp'
import { sharedAgyLaunchHome } from './antigravity-chat-backend'

function antigravityVshuHomeCatalogFingerprints(): string[] {
  const data = getProfileUserDataPath()
  return [
    antigravityAgyVshuAccountHome(data),
    { variable: 'GEMINI_HOME', path: join(data, ANTIGRAVITY_CHAT_HOME_FOLDER) }
  ].map((accountHome) =>
    agentModelCatalogFingerprint({ agent: 'antigravity', accountHome, wslDistro: null })
  )
}

/** What agy's own login served: the model lists taken with it, the chats running on it, and the
 *  checks that vouched for it. The catalog of the HOME chats launch with goes once that is known. */
export function forgetAgyLogin(
  runtime: VshuRuntimeService,
  options?: { signedIn?: boolean }
): void {
  noteAgyLoginChanged()
  if (options?.signedIn) {
    const antigravityChatAuth = runtime.requireStore().getSettings().antigravityChatAuth
    if (savedChatAuthUsesAgyLogin(antigravityChatAuth)) {
      noteAntigravityAgySignedIn({ antigravityChatAuth }, { publish: false })
    }
  }
  const launchHome = sharedAgyLaunchHome(runtime)
  // Vshu's homes list with agy's Google login too (Enterprise, the retired server's chats).
  const own = [...antigravityHostCatalogFingerprints(), ...antigravityVshuHomeCatalogFingerprints()]
  agentModelCatalogStore.forgetSeenRows(own)
  agentModelCatalogStore.clearAgentUnavailable('antigravity', 'notSignedIn')
  // A listing started after the change, such as a Refresh, is already the new login's.
  const before = agentModelCatalogStore.runningListings()
  void launchHome.then((home) => {
    const launch = home ? antigravityHostCatalogFingerprints(home) : []
    agentModelCatalogStore.forgetSeenRows(
      launch.filter((key) => !own.includes(key)),
      before
    )
  })
  // The cached answer vouched for the previous login.
  forgetAntigravityHostAcpChecks()
}
