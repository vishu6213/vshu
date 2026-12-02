import type {
  AiVaultAgent,
  AiVaultScanIssue,
  AiVaultSession
} from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { extractString } from '../../../../shared/text/trimmed-string'
import { splitWorktreeIdForFilesystem } from '../../../../shared/worktree/id'
import type { TranscriptMessage } from '../../transcripts/session-transcript-consumers'

export type VshuJournalDiscoveryRow = {
  sessionId: string
  nativeId: string | null
  agent: AiVaultAgent
  cwd: string | null
  mtimeMs: number
  lastSequence: number
}

export type VshuJournalDiscoverValue = {
  rows: VshuJournalDiscoveryRow[]
  issues: AiVaultScanIssue[]
}

export type VshuJournalCaptureValue = {
  session: AiVaultSession | null
  messages: TranscriptMessage[]
}

export type VshuJournalDiscoverRequest = {
  id: number
  kind: 'vshuJournalDiscover'
  dbPath: string
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}

export type VshuJournalParseRequest = {
  id: number
  kind: 'vshuJournalParse'
  dbPath: string
  vshuSessionId: string
  platform: NodeJS.Platform
  fullFirstUserPrompt?: boolean
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}

export type VshuJournalCaptureRequest = {
  id: number
  kind: 'vshuJournalCapture'
  dbPath: string
  vshuSessionId: string
  platform: NodeJS.Platform
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}

export type VshuJournalSqliteRequest =
  | VshuJournalDiscoverRequest
  | VshuJournalParseRequest
  | VshuJournalCaptureRequest

export type VshuJournalSqliteResponse =
  | { id: number; ok: true; kind: 'vshuJournalDiscover'; value: VshuJournalDiscoverValue }
  | { id: number; ok: true; kind: 'vshuJournalParse'; value: AiVaultSession | null }
  | { id: number; ok: true; kind: 'vshuJournalCapture'; value: VshuJournalCaptureValue }
  | { id: number; ok: false; error: string }

export function isVshuJournalSqliteRequest(request: {
  kind: string
}): request is VshuJournalSqliteRequest {
  return (
    request.kind === 'vshuJournalDiscover' ||
    request.kind === 'vshuJournalParse' ||
    request.kind === 'vshuJournalCapture'
  )
}

export function resolveVshuJournalRecordCwd(
  launchDirectory: string | null,
  workspaceId: string | null,
  workspaceKind: string | null,
  folderWorkspacePathsById?: Readonly<Record<string, string>>
): string | null {
  if (launchDirectory) {
    return launchDirectory
  }
  if (!workspaceId) {
    return null
  }
  if (workspaceKind === 'folder') {
    return extractString(folderWorkspacePathsById?.[workspaceId])
  }
  return splitWorktreeIdForFilesystem(workspaceId)?.worktreePath ?? null
}
