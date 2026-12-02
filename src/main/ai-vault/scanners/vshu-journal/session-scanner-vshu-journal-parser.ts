import type { AiVaultSession } from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { shouldCaptureFullFirstUserPrompt } from '../../prompts/session-scanner-first-user-prompt'
import {
  throwIfAiVaultScanCancelled,
  waitForAiVaultScan
} from '../../scan-lifecycle/ai-vault-scan-cancellation'
import type { TranscriptMessageSink } from '../../transcripts/session-transcript-consumers'
import {
  captureVshuJournalSessionViaWorker,
  parseVshuJournalSessionViaWorker
} from './session-scanner-vshu-journal-worker'

export async function parseVshuJournalSession(args: {
  dbPath: string
  vshuSessionId: string
  platform: NodeJS.Platform
  messages?: TranscriptMessageSink
  signal?: AbortSignal
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}): Promise<AiVaultSession | null> {
  throwIfAiVaultScanCancelled(args.signal)
  if (!args.messages?.active) {
    return parseVshuJournalSessionViaWorker({
      dbPath: args.dbPath,
      vshuSessionId: args.vshuSessionId,
      platform: args.platform,
      fullFirstUserPrompt: shouldCaptureFullFirstUserPrompt(),
      folderWorkspacePathsById: args.folderWorkspacePathsById,
      signal: args.signal
    })
  }
  const { session, messages } = await captureVshuJournalSessionViaWorker({
    dbPath: args.dbPath,
    vshuSessionId: args.vshuSessionId,
    platform: args.platform,
    folderWorkspacePathsById: args.folderWorkspacePathsById,
    signal: args.signal
  })
  for (const message of messages) {
    throwIfAiVaultScanCancelled(args.signal)
    args.messages.push(message)
    await waitForAiVaultScan(args.messages.drain?.() ?? Promise.resolve(), args.signal)
  }
  throwIfAiVaultScanCancelled(args.signal)
  return session
}
