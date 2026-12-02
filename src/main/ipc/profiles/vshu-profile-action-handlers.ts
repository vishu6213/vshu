import { ipcMain, type WebContents } from 'electron'
import type { Store } from '../../persistence/loading-store/store'
import { relaunchApp, type AppRelaunchReason } from '../../startup/quit/app-relaunch'
import { quitProcess } from '../../startup/quit/process-quit-request'
import type {
  CreateLocalVshuProfileArgs,
  CreateLocalVshuProfileResult,
  CreateCloudLinkedVshuProfileArgs,
  CreateCloudLinkedVshuProfileResult,
  FindVshuProfileProjectsByPathArgs,
  FindVshuProfileProjectsByPathResult,
  RefreshCurrentVshuProfileAuthResult,
  SwitchVshuProfileArgs,
  SwitchVshuProfileResult,
  TransferVshuProfileProjectArgs,
  TransferVshuProfileProjectResult,
  ConnectCurrentVshuProfileResult,
  SelectVshuProfileOrgArgs,
  SelectVshuProfileOrgResult,
  SignOutCurrentVshuProfileResult
} from '../../../shared/vshu-profiles/vshu-profiles'
import {
  createLocalVshuProfile,
  getVshuProfileListState,
  setActiveVshuProfile
} from '../../vshu-profiles/profile-index-store'
import { initializeNewVshuProfileState } from '../../vshu-profiles/storage/new-profile-state'
import { getProfileUserDataPath } from '../../vshu-profiles/profile-storage-paths'
import { transferVshuProfileProject } from '../../vshu-profiles/project-transfer/profile-project-transfer'
import { transferActiveProfileProject } from '../../vshu-profiles/project-transfer/profile-active-transfer'
import { findVshuProfileProjectsByPath } from '../../vshu-profiles/catalog/profile-project-presence'
import {
  flushActiveProfileBeforeFileMutation,
  flushActiveProfileBeforeRelaunch
} from '../../vshu-profiles/storage/profile-persistence-deadline'
import { normalizeExecutionHostId } from '../../../shared/execution-host/execution-host'
import type { VshuAccountService } from '../../vshu-profiles/vshu-account-service'
import {
  isVshuCloudConsoleSection,
  type VshuCloudConsoleOpenResult
} from '../../../shared/vshu-cloud-console'
import { cancelVshuCloudSignIn } from '../../vshu-profiles/cloud-auth/profile-cloud-sign-in-progress'
import { isSignInRequiredByManagedPolicy } from '../../vshu-profiles/managed-policy/managed-policy-state'
import { profileIdFromArgs } from './vshu-profile-id-arg'
import { transferProjectArgsFromUnknown } from './vshu-profile-project-transfer-args'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'

export type RegisterVshuProfileHandlersOptions = {
  onBeforeRelaunch?: () => void | Promise<void>
}

function findProjectsByPathArgsFromUnknown(args: unknown): FindVshuProfileProjectsByPathArgs {
  if (!args || typeof args !== 'object') {
    throw new Error('invalid_vshu_profile_project_path')
  }
  const candidate = args as FindVshuProfileProjectsByPathArgs
  const path = typeof candidate.path === 'string' ? candidate.path.trim() : ''
  if (!path) {
    throw new Error('invalid_vshu_profile_project_path')
  }
  let executionHostId: FindVshuProfileProjectsByPathArgs['executionHostId'] = null
  if (candidate.executionHostId !== null && candidate.executionHostId !== undefined) {
    if (typeof candidate.executionHostId !== 'string') {
      throw new Error('invalid_vshu_profile_project_path')
    }
    executionHostId = normalizeExecutionHostId(candidate.executionHostId)
    if (!executionHostId) {
      throw new Error('invalid_vshu_profile_project_path')
    }
  }
  return {
    path,
    connectionId:
      typeof candidate.connectionId === 'string' ? candidate.connectionId.trim() || null : null,
    executionHostId,
    excludeProfileId:
      typeof candidate.excludeProfileId === 'string'
        ? candidate.excludeProfileId.trim() || null
        : null
  }
}

function orgIdFromUnknown(args: unknown): string {
  if (!args || typeof args !== 'object') {
    throw new Error('invalid_vshu_profile_org_selection')
  }
  const orgId = (args as SelectVshuProfileOrgArgs).orgId?.trim()
  if (!orgId) {
    throw new Error('invalid_vshu_profile_org_selection')
  }
  return orgId
}

function createCloudLinkedProfileArgsFromUnknown(args: unknown): CreateCloudLinkedVshuProfileArgs {
  if (!args || typeof args !== 'object') {
    return {}
  }
  const candidate = args as CreateCloudLinkedVshuProfileArgs
  const orgId = typeof candidate.orgId === 'string' ? candidate.orgId.trim() : undefined
  const name = typeof candidate.name === 'string' ? candidate.name.trim() : undefined
  return {
    ...(orgId ? { orgId } : {}),
    ...(name ? { name } : {})
  }
}

async function runBeforeProfileRelaunch(
  onBeforeRelaunch?: () => void | Promise<void>
): Promise<void> {
  try {
    await onBeforeRelaunch?.()
  } catch (error) {
    console.warn(
      '[vshu-profiles] Pre-relaunch cleanup failed; continuing profile switch:',
      error instanceof Error ? error.name : typeof error
    )
  }
}

type ProfileRelaunchReason = Extract<AppRelaunchReason, `profile-${string}`>

function scheduleProfileRelaunch(reason: ProfileRelaunchReason, sender: WebContents): void {
  if (!sender.isDestroyed()) {
    sender.send('app:restart-committed')
  }
  setTimeout(() => {
    relaunchApp(reason)
    // Normal quit preserves renderer scrollback, PTY teardown, stats flush and final daemon checkpoints.
    quitProcess()
  }, 150)
}

export function registerVshuProfileActionHandlers(
  store: Store,
  vshuAccount: VshuAccountService,
  options: RegisterVshuProfileHandlersOptions = {},
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle(
    'vshuProfiles:createLocal',
    (_event, args?: CreateLocalVshuProfileArgs): CreateLocalVshuProfileResult => {
      if (isSignInRequiredByManagedPolicy()) {
        throw new Error('local_profile_disabled_by_managed_policy')
      }
      const result = createLocalVshuProfile(args)
      initializeNewVshuProfileState(result.profile.id, store.getSettings().telemetry)
      return result
    }
  )

  ipc.handle(
    'vshuProfiles:switch',
    async (event, args: SwitchVshuProfileArgs): Promise<SwitchVshuProfileResult> => {
      const profileId = profileIdFromArgs(args)
      const current = getVshuProfileListState()
      if (profileId === current.activeProfileId) {
        return { status: 'already-active' }
      }
      if (isSignInRequiredByManagedPolicy()) {
        const target = current.profiles.find((profile) => profile.id === profileId)
        if (!target || target.kind === 'local' || !target.cloud) {
          throw new Error('local_profile_disabled_by_managed_policy')
        }
      }

      // Flush the source profile before switching the startup index; keep its writer alive through relaunch cleanup.
      await flushActiveProfileBeforeRelaunch(store)
      setActiveVshuProfile(profileId)
      await runBeforeProfileRelaunch(options.onBeforeRelaunch)

      scheduleProfileRelaunch('profile-switch', event.sender)

      return { status: 'relaunching' }
    }
  )

  ipc.handle(
    'vshuProfiles:transferProject',
    async (
      event,
      rawArgs: TransferVshuProfileProjectArgs
    ): Promise<TransferVshuProfileProjectResult> => {
      const args = transferProjectArgsFromUnknown(rawArgs)
      const current = getVshuProfileListState()
      if (args.targetProfileId === current.activeProfileId) {
        throw new Error('active_target_vshu_profile_transfer_requires_relaunch')
      }
      if (args.mode === 'move' && args.sourceProfileId === current.activeProfileId) {
        // Finish transfer before relaunch side effects so validation failure cannot strand the app quitting.
        const result = await transferActiveProfileProject(
          args,
          getProfileUserDataPath(),
          store,
          async () => {
            await runBeforeProfileRelaunch(options.onBeforeRelaunch)
            scheduleProfileRelaunch('profile-transfer', event.sender)
          }
        )
        if (result.status === 'transferred') {
          await runBeforeProfileRelaunch(options.onBeforeRelaunch)
          try {
            setActiveVshuProfile(args.targetProfileId)
          } finally {
            // The source has already changed and its writer cannot resume.
            scheduleProfileRelaunch('profile-transfer', event.sender)
          }
          return { ...result, willRelaunch: true }
        }
        return result
      }
      if (args.sourceProfileId !== current.activeProfileId) {
        await store.flushPendingOrThrowAsync({ drainToStableGeneration: false })
        return transferVshuProfileProject(args, getProfileUserDataPath())
      }
      const maintenance = await flushActiveProfileBeforeFileMutation(store)
      try {
        return transferVshuProfileProject(args, getProfileUserDataPath())
      } finally {
        await maintenance.resume()
      }
    }
  )

  ipc.handle(
    'vshuProfiles:findProjectProfiles',
    (_event, rawArgs: FindVshuProfileProjectsByPathArgs): FindVshuProfileProjectsByPathResult =>
      findVshuProfileProjectsByPath(
        findProjectsByPathArgsFromUnknown(rawArgs),
        getProfileUserDataPath()
      )
  )

  ipc.handle('vshuProfiles:connectCurrent', (): Promise<ConnectCurrentVshuProfileResult> =>
    vshuAccount.connect()
  )

  ipc.handle('vshuProfiles:cancelSignIn', (): void => cancelVshuCloudSignIn())

  ipc.handle(
    'vshuProfiles:createCloudLinked',
    async (
      _event,
      rawArgs?: CreateCloudLinkedVshuProfileArgs
    ): Promise<CreateCloudLinkedVshuProfileResult> =>
      vshuAccount.createCloudLinked(createCloudLinkedProfileArgsFromUnknown(rawArgs), (profileId) =>
        initializeNewVshuProfileState(profileId, store.getSettings().telemetry)
      )
  )

  ipc.handle('vshuProfiles:refreshAuth', (): Promise<RefreshCurrentVshuProfileAuthResult> =>
    vshuAccount.refreshAuth()
  )

  ipc.handle('vshuProfiles:signOutCurrent', (): Promise<SignOutCurrentVshuProfileResult> =>
    vshuAccount.signOut()
  )

  ipc.handle(
    'vshuProfiles:selectOrg',
    async (_event, rawArgs: SelectVshuProfileOrgArgs): Promise<SelectVshuProfileOrgResult> =>
      vshuAccount.selectOrg(orgIdFromUnknown(rawArgs))
  )

  ipc.handle(
    'vshuProfiles:openCloudConsole',
    async (_event, rawArgs: unknown): Promise<VshuCloudConsoleOpenResult> => {
      const section =
        typeof rawArgs === 'object' && rawArgs !== null && 'section' in rawArgs
          ? rawArgs.section
          : undefined
      if (!isVshuCloudConsoleSection(section)) {
        return { status: 'failed', error: 'invalid_vshu_cloud_console_section' }
      }
      return vshuAccount.openConsole(section)
    }
  )
}
