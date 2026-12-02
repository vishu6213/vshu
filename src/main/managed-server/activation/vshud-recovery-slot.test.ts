import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { format } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getRemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import { setupFailure } from '../../ssh/host-server/ssh-host-server-setup-failure'
import { sshHostServerSetupRemedy } from '../../../shared/remote-runtime/ssh/ssh-host-server-setup-remedy'
import { VSHUD_STARTUP_FAILURE_PREFIX } from '../../../shared/remote-runtime/vshud-lifecycle/vshud-startup-failure'
import {
  acquireVshudInstanceLock,
  VSHUD_LOCK_FILE_NAME
} from '../../vshud/instance-lock/vshud-instance-lock'
import { VshudInstanceLockError } from '../../vshud/instance-lock/vshud-data-root-privacy'
import type { VshudHostTransport } from '../install/vshud-host-transport'
import type * as RuntimeControl from '../install/vshud-remote-runtime-control'
import type * as LogTail from '../install/vshud-remote-log-tail'
import { ensureVshudSlotServing, type VshudSlotOptions } from './vshud-recovery-slot'

// Host answers in order: slot liveness before the launch, then the data-root owner probe after it failed.
const host = vi.hoisted((): { exec: string[]; log: string } => ({ exec: [], log: '' }))
vi.mock('../install/vshud-remote-runtime-control', async (importOriginal) => ({
  ...(await importOriginal<typeof RuntimeControl>()),
  execVshudRemote: async () => host.exec.shift() ?? 'UNKNOWN',
  // The launched vshud exits before readiness, as one refused the instance lock does.
  launchVshudAndAwaitReadiness: async () => ({ state: 'pending' })
}))
vi.mock('../install/vshud-remote-log-tail', async (importOriginal) => {
  const actual = await importOriginal<typeof LogTail>()
  // The real parser applies the same bounds and redaction as a host read.
  const withVshudLogTail: typeof actual.withVshudLogTail = async (target, _dir, message) =>
    `${message}\nLast lines of vshud.log:\n${actual.parseVshudLogTail(target.host, host.log)}`
  return { ...actual, withVshudLogTail }
})

const options: VshudSlotOptions = {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the mocked runtime control answers every host command this test reaches.
  conn: {} as VshudHostTransport,
  host: getRemoteHostPlatform('linux-x64'),
  remoteHome: '/home/u',
  nodePath: 'node',
  userDataDir: '/home/u/.vshu',
  bindHost: '127.0.0.1',
  port: 6768
}
const identity = { version: '0.1.0+a67f', remoteDir: '/home/u/.vshu-remote/vshud', buildHash: 'h' }

let dataRoot = ''

/** What vshud's failStartup writes to vshud.log when acquiring the data root's lock is refused. */
function refusedStartupFailure(): string {
  try {
    acquireVshudInstanceLock(dataRoot)
    throw new Error('expected the acquire to be refused')
  } catch (error) {
    return format(VSHUD_STARTUP_FAILURE_PREFIX, error)
  }
}

function heldLockStartupFailure(): string {
  const lock = acquireVshudInstanceLock(dataRoot)
  try {
    return refusedStartupFailure()
  } finally {
    lock.release()
  }
}

async function failedStart(): Promise<unknown> {
  return await ensureVshudSlotServing(options, identity).then(
    () => {
      throw new Error('expected the start to fail')
    },
    (error: unknown) => error
  )
}

describe('ensureVshudSlotServing', () => {
  beforeEach(() => {
    dataRoot = mkdtempSync(join(tmpdir(), 'vshud-recovery-slot-'))
    host.exec = ['DEAD', `LIVE ${VSHUD_LOCK_FILE_NAME} ${process.pid}`]
    host.log = heldLockStartupFailure()
  })
  afterEach(() => rmSync(dataRoot, { recursive: true, force: true }))

  it('tells the user to stop the vshud that holds the data root', async () => {
    const failure = setupFailure(await failedStart())
    expect(failure.detail).toContain(`(pid ${process.pid},`)
    expect(sshHostServerSetupRemedy(failure.code)).toBe('stop-unmanaged-runtime')
  })

  it.each(['CLEAR', `LIVE ${VSHUD_LOCK_FILE_NAME} 4242`])(
    'keeps a plain retry when the refused owner no longer holds the data root (%s)',
    async (owner) => {
      host.exec = ['DEAD', owner]
      expect(setupFailure(await failedStart()).code).toBeUndefined()
    }
  )

  it('keeps a plain retry when vshud refused a lock that is still being written', async () => {
    writeFileSync(join(dataRoot, VSHUD_LOCK_FILE_NAME), '{')
    host.log = refusedStartupFailure()
    expect(host.log).toContain("code: 'vshud_instance_lock_held'")
    expect(setupFailure(await failedStart()).code).toBeUndefined()
  })

  it('keeps a plain retry when a later startup failure follows the refusal', async () => {
    host.log += `\n${format(VSHUD_STARTUP_FAILURE_PREFIX, new Error('EADDRINUSE'))}`
    expect(setupFailure(await failedStart()).code).toBeUndefined()
  })

  it('keeps a plain retry when vshud could not judge a holder on another machine', async () => {
    host.log = format(
      VSHUD_STARTUP_FAILURE_PREFIX,
      new VshudInstanceLockError('vshud_instance_lock_holder_unverifiable', 'held on login1')
    )
    expect(setupFailure(await failedStart()).code).toBeUndefined()
  })
})
