import { VSHU_CLOUD_TEAM_POLICY_FLAGS } from '../../shared/vshu-profiles/vshu-cloud-team-policy'
import { isTeamFeatureBlocked } from '../vshu-profiles/cloud-auth/active-team-capabilities'

export function isKeepAwakeBlockedByTeam(): boolean {
  return isTeamFeatureBlocked(VSHU_CLOUD_TEAM_POLICY_FLAGS.keepAwake)
}
