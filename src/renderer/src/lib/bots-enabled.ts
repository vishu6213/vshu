// Whether bots are on: the user's setting, unless their Vshu Cloud team blocks them. Kept apart from the bot
// catalog so workspace activation and the app rail can read it without importing the catalog (which imports them).
import type { AppState } from '@/store/types'
import {
  isVshuCloudTeamFeatureBlocked,
  VSHU_CLOUD_TEAM_POLICY_FLAGS
} from '../../../shared/vshu-profiles/vshu-cloud-team-policy'

export function selectBotsEnabled(
  state: Pick<AppState, 'settings' | 'vshuProfileAuthStatus'>
): boolean {
  return (
    state.settings?.botsEnabled !== false &&
    !isVshuCloudTeamFeatureBlocked(state.vshuProfileAuthStatus, VSHU_CLOUD_TEAM_POLICY_FLAGS.bots)
  )
}
