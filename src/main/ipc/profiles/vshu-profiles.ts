import { ipcMain } from 'electron'
import type { Store } from '../../persistence/loading-store/store'
import type {
  VshuCloudSignInProgress,
  VshuProfileAuthStatus,
  VshuProfileListResult
} from '../../../shared/vshu-profiles/vshu-profiles'
import { getVshuProfileListState } from '../../vshu-profiles/profile-index-store'
import { isMultiProfileUiEnabled } from '../../vshu-profiles/profile-ui-scope'
import type { VshuAccountService } from '../../vshu-profiles/vshu-account-service'
import { onVshuCloudSessionInvalidated } from '../../vshu-profiles/cloud-session/profile-cloud-session-invalidation'
import {
  broadcastVshuProfileAuthStatusChanged,
  broadcastVshuProfileSignInProgressChanged,
  broadcastTeamPolicyChanges
} from './vshu-profile-auth-status-broadcast'
import {
  getVshuCloudSignInProgress,
  onVshuCloudSignInProgressChanged
} from '../../vshu-profiles/cloud-auth/profile-cloud-sign-in-progress'
import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'
import type { RegisterVshuProfileHandlersOptions } from './vshu-profile-action-handlers'

const VSHU_PROFILE_ACTION_IPC_CHANNELS = [
  'vshuProfiles:createLocal',
  'vshuProfiles:switch',
  'vshuProfiles:transferProject',
  'vshuProfiles:findProjectProfiles',
  'vshuProfiles:connectCurrent',
  'vshuProfiles:cancelSignIn',
  'vshuProfiles:createCloudLinked',
  'vshuProfiles:refreshAuth',
  'vshuProfiles:signOutCurrent',
  'vshuProfiles:selectOrg',
  'vshuProfiles:openCloudConsole'
] as const

const VSHU_PROFILE_ORG_MEMBER_IPC_CHANNELS = [
  'vshuProfiles:orgMembersList',
  'vshuProfiles:orgMemberInvite',
  'vshuProfiles:orgInviteRevoke',
  'vshuProfiles:orgMemberChangeRole',
  'vshuProfiles:orgMemberRemove'
] as const

export function registerVshuProfileHandlers(
  store: Store,
  vshuAccount: VshuAccountService,
  options: RegisterVshuProfileHandlersOptions = {}
): void {
  ipcMain.handle('vshuProfiles:list', (): VshuProfileListResult => ({
    ...getVshuProfileListState(),
    multiProfileUi: isMultiProfileUiEnabled()
  }))

  ipcMain.handle('vshuProfiles:authStatus', (): VshuProfileAuthStatus =>
    vshuAccount.getAuthStatus()
  )

  ipcMain.handle('vshuProfiles:signInProgress', (): VshuCloudSignInProgress | null =>
    getVshuCloudSignInProgress()
  )

  // Push background invalidation; re-entering onAuthMutation would loop into the relay coordinator that just failed.
  onVshuCloudSessionInvalidated(broadcastVshuProfileAuthStatusChanged)
  broadcastTeamPolicyChanges()
  onVshuCloudSignInProgressChanged(broadcastVshuProfileSignInProgressChanged)

  registerLazyIpcHandleGroup(VSHU_PROFILE_ACTION_IPC_CHANNELS, async (ipc) => {
    const { registerVshuProfileActionHandlers } = await import('./vshu-profile-action-handlers')
    registerVshuProfileActionHandlers(store, vshuAccount, options, ipc)
  })

  registerLazyIpcHandleGroup(VSHU_PROFILE_ORG_MEMBER_IPC_CHANNELS, async (ipc) => {
    const { registerVshuProfileOrgMemberHandlers } =
      await import('./vshu-profile-org-members-handlers')
    registerVshuProfileOrgMemberHandlers(ipc)
  })
}
