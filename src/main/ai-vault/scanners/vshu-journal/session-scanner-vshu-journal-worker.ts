import type {
  AiVaultScanIssue,
  AiVaultSession
} from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { aiVaultScanIssueText } from '../../../../shared/ai-vault/scanning/ai-vault-scan-issue-copy'
import { errorMessage } from '../../../../shared/errors/error-message'
import { locateForeignSqliteReaderEntry } from '../../../foreign-sqlite-readers/foreign-sqlite-reader-entry-path'
import { WorkerThreadRequestQueue } from '../../../worker-threads/worker-thread-request-queue'
import { spawnWorkerThread } from '../../../worker-threads/worker-thread-spawn'
import type { WorkerThreadFactory } from '../../../worker-threads/worker-thread-transport'
import { parseOpenCodeSqliteCaptureValue } from '../opencode/reader-transport/session-scanner-opencode-sqlite-worker-response'
import type {
  VshuJournalCaptureValue,
  VshuJournalDiscoveryRow,
  VshuJournalSqliteRequest,
  VshuJournalSqliteResponse
} from './vshu-journal-sqlite-protocol'

const DISCOVER_TIMEOUT_MS = 30_000
const PARSE_TIMEOUT_MS = 15_000
const CAPTURE_TIMEOUT_MS = 30_000
const IDLE_TEARDOWN_MS = 30_000
const MAX_CONSECUTIVE_DEATHS = 3

class VshuJournalWorkerUnavailableError extends Error {}

export class VshuJournalSqliteWorkerClient {
  private readonly requests: WorkerThreadRequestQueue<
    VshuJournalSqliteRequest,
    VshuJournalSqliteResponse
  >

  constructor(options: {
    workerFactory: WorkerThreadFactory
    log?: (message: string) => void
    idleTeardownMs?: number
  }) {
    const log = options.log ?? ((message: string) => console.warn(message))
    this.requests = new WorkerThreadRequestQueue({
      factory: options.workerFactory,
      idleTeardownMs: options.idleTeardownMs ?? IDLE_TEARDOWN_MS,
      queueCap: {
        maxQueuedCalls: 64,
        describeFull: () => 'Vshu journal SQLite reader queue is full.'
      },
      maxConsecutiveDeaths: MAX_CONSECUTIVE_DEATHS,
      createUnavailableError: (message) => new VshuJournalWorkerUnavailableError(message),
      describeTimeout: (ms) => `Vshu journal SQLite worker timed out after ${ms}ms`,
      describeExit: (code) => `Vshu journal SQLite worker exited with code ${code}`,
      describeCrashLoop: (lastError) =>
        `Vshu journal SQLite worker crashed repeatedly; skipping remaining sessions (${lastError})`,
      onUnavailable: (err) =>
        log(
          `Vshu journal SQLite worker unavailable; skipping journal history. ${errorMessage(err)}`
        )
    })
  }

  async discover(args: {
    dbPath: string
    folderWorkspacePathsById?: Readonly<Record<string, string>>
    issues: AiVaultScanIssue[]
    signal?: AbortSignal
  }): Promise<VshuJournalDiscoveryRow[]> {
    try {
      const response = await this.dispatch(
        (id) => ({
          id,
          kind: 'vshuJournalDiscover',
          dbPath: args.dbPath,
          ...(args.folderWorkspacePathsById
            ? { folderWorkspacePathsById: args.folderWorkspacePathsById }
            : {})
        }),
        DISCOVER_TIMEOUT_MS,
        args.signal
      )
      if (response.kind !== 'vshuJournalDiscover') {
        throw new Error('Unexpected Vshu journal discover response.')
      }
      args.issues.push(...response.value.issues)
      return response.value.rows
    } catch (err) {
      if (args.signal?.aborted) {
        throw err
      }
      args.issues.push({
        agent: 'devin',
        kind: 'scope',
        path: args.dbPath,
        ...(err instanceof VshuJournalWorkerUnavailableError
          ? aiVaultScanIssueText('openCodeScannerUnavailable')
          : aiVaultScanIssueText('openCodeScanIncomplete', { detail: errorMessage(err) }))
      })
      return []
    }
  }

  async parse(args: {
    dbPath: string
    vshuSessionId: string
    platform: NodeJS.Platform
    fullFirstUserPrompt?: boolean
    folderWorkspacePathsById?: Readonly<Record<string, string>>
    signal?: AbortSignal
  }): Promise<AiVaultSession | null> {
    const response = await this.dispatch(
      (id) => ({
        id,
        kind: 'vshuJournalParse',
        dbPath: args.dbPath,
        vshuSessionId: args.vshuSessionId,
        platform: args.platform,
        ...(args.fullFirstUserPrompt ? { fullFirstUserPrompt: true } : {}),
        ...(args.folderWorkspacePathsById
          ? { folderWorkspacePathsById: args.folderWorkspacePathsById }
          : {})
      }),
      PARSE_TIMEOUT_MS,
      args.signal
    )
    if (response.kind !== 'vshuJournalParse') {
      throw new Error('Unexpected Vshu journal parse response.')
    }
    return response.value
  }

  async capture(args: {
    dbPath: string
    vshuSessionId: string
    platform: NodeJS.Platform
    folderWorkspacePathsById?: Readonly<Record<string, string>>
    signal?: AbortSignal
  }): Promise<VshuJournalCaptureValue> {
    const response = await this.dispatch(
      (id) => ({
        id,
        kind: 'vshuJournalCapture',
        dbPath: args.dbPath,
        vshuSessionId: args.vshuSessionId,
        platform: args.platform,
        ...(args.folderWorkspacePathsById
          ? { folderWorkspacePathsById: args.folderWorkspacePathsById }
          : {})
      }),
      CAPTURE_TIMEOUT_MS,
      args.signal
    )
    if (response.kind !== 'vshuJournalCapture') {
      throw new Error('Unexpected Vshu journal capture response.')
    }
    return parseOpenCodeSqliteCaptureValue(response.value)
  }

  dispose(): void {
    this.requests.dispose()
  }

  private async dispatch(
    buildRequest: (id: number) => VshuJournalSqliteRequest,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<Extract<VshuJournalSqliteResponse, { ok: true }>> {
    const response = await this.requests.dispatch(buildRequest, timeoutMs, signal)
    if (!response.ok) {
      throw new Error(response.error)
    }
    return response
  }
}

let sharedClient: Promise<VshuJournalSqliteWorkerClient> | null = null
let reportedMissingBundle = false

export function getVshuJournalSqliteClient(): Promise<VshuJournalSqliteWorkerClient> {
  if (sharedClient) {
    return sharedClient
  }
  const pending = locateForeignSqliteReaderEntry(__dirname).then((workerPath) => {
    if (!workerPath && sharedClient === pending) {
      sharedClient = null
    }
    if (workerPath) {
      reportedMissingBundle = false
    }
    return new VshuJournalSqliteWorkerClient({
      ...(workerPath ? {} : { log: reportMissingBundleOnce }),
      workerFactory: () => {
        if (!workerPath) {
          throw new Error(`Vshu journal SQLite worker entry not found under ${__dirname}`)
        }
        return spawnWorkerThread(workerPath, { name: 'vshu-foreign-sqlite-reader' })
      }
    })
  })
  sharedClient = pending
  return pending
}

function reportMissingBundleOnce(message: string): void {
  if (!reportedMissingBundle) {
    reportedMissingBundle = true
    console.warn(message)
  }
}

export async function discoverVshuJournalRowsViaWorker(args: {
  dbPath: string
  folderWorkspacePathsById?: Readonly<Record<string, string>>
  issues: AiVaultScanIssue[]
  signal?: AbortSignal
}): Promise<VshuJournalDiscoveryRow[]> {
  return (await getVshuJournalSqliteClient()).discover(args)
}

export async function parseVshuJournalSessionViaWorker(args: {
  dbPath: string
  vshuSessionId: string
  platform: NodeJS.Platform
  fullFirstUserPrompt?: boolean
  folderWorkspacePathsById?: Readonly<Record<string, string>>
  signal?: AbortSignal
}): Promise<AiVaultSession | null> {
  return (await getVshuJournalSqliteClient()).parse(args)
}

export async function captureVshuJournalSessionViaWorker(args: {
  dbPath: string
  vshuSessionId: string
  platform: NodeJS.Platform
  folderWorkspacePathsById?: Readonly<Record<string, string>>
  signal?: AbortSignal
}): Promise<VshuJournalCaptureValue> {
  return (await getVshuJournalSqliteClient()).capture(args)
}
