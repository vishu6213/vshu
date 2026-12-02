/** The host's own Vshu account sign-in, which a phone runs on the host it names; spread into the
 *  execution-host routes. Signing in/out needs the same power as running commands on the host. */
export const MOBILE_VSHU_ACCOUNT_RPC_METHODS = [
  'vshuAccount.selectOrg',
  'vshuAccount.signIn.cancel',
  'vshuAccount.signIn.complete',
  'vshuAccount.signIn.start',
  'vshuAccount.signIn.wait',
  'vshuAccount.signOut',
  'vshuAccount.status',
  'vshuAccount.subscribe',
  'vshuAccount.unsubscribe'
] as const
