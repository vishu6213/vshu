import type { VshuManagedAuthGateState } from '../../../../shared/vshu-profiles/vshu-managed-policy'
import { getActiveManagedAuthGate } from '../../../vshu-profiles/cloud-auth/active-team-capabilities'
import type { RpcEnvelopeMeta, RpcRequest, RpcResponse } from '../core'
import { errorResponse } from '../responses/rpc-response'

const MANAGED_GATE_ALLOWED_PREFIXES = ['vshuAccount.']
// `status.get` is called first by `vshu auth login` before `vshuAccount.signIn.start`.
const MANAGED_GATE_ALLOWED_METHODS = new Set(['status.get'])

export function isRpcMethodAllowedUnderManagedGate(methodName: string): boolean {
  if (MANAGED_GATE_ALLOWED_METHODS.has(methodName)) {
    return true
  }
  return MANAGED_GATE_ALLOWED_PREFIXES.some((prefix) => methodName.startsWith(prefix))
}

export function managedAuthGateErrorMessage(gate: VshuManagedAuthGateState): string {
  switch (gate.reason) {
    case 'policy-invalid':
      return `Vshu is locked because the device's organization policy is invalid (${gate.error ?? 'unknown error'}). Contact your IT administrator.`
    case 'org-switch-required':
      return 'Switch to an organization approved for this device before using Vshu (`vshu auth login`).'
    case 'org-mismatch':
      return 'Vshu is managed by your organization. Sign in with an account belonging to an approved organization (`vshu auth login`).'
    case 'offline-grace-expired':
      return 'Your organization session needs to be refreshed online. Reconnect to the internet and sign in again (`vshu auth login`).'
    case 'sign-in-required':
    case undefined:
      return 'Sign in is required by your organization before using Vshu (`vshu auth login`).'
  }
}

export function managedAuthRpcFence(
  request: RpcRequest,
  meta: RpcEnvelopeMeta
): RpcResponse | null {
  if (isRpcMethodAllowedUnderManagedGate(request.method)) {
    return null
  }
  const gate = getActiveManagedAuthGate()
  if (!gate?.blocked) {
    return null
  }
  return errorResponse(request.id, meta, 'forbidden', managedAuthGateErrorMessage(gate))
}
