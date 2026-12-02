import type { VshuProfileSummary } from '../../../shared/vshu-profiles/vshu-profiles'
import { readStoredTeamPolicySession } from '../cloud-session/profile-cloud-session-store'
import { initializeManagedPolicy } from '../managed-policy/managed-policy-state'
import { initializeActiveTeamProfile } from './active-team-capabilities'

export async function initializeTeamCapabilities(
  userDataPath: string,
  profile: VshuProfileSummary
): Promise<void> {
  await initializeManagedPolicy()
  const finish = initializeActiveTeamProfile(userDataPath, profile)
  if (profile.cloud) {
    finish(await readStoredTeamPolicySession(profile.id, userDataPath))
  }
}
