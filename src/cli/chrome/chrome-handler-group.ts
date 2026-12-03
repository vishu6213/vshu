import type { HandlerGroup } from '../dispatch/handler-group-manifest'

export const CHROME_HANDLER_GROUP: HandlerGroup = {
  name: 'chrome',
  keys: [
    'chrome status',
    'chrome tabs',
    'chrome navigate',
    'chrome snapshot',
    'chrome click',
    'chrome type',
    'chrome press',
    'chrome scroll',
    'chrome screenshot',
    'chrome tab',
    'chrome new-tab',
    'chrome wait',
    'chrome install',
    'chrome bridge'
  ],
  load: async () => (await import('./chrome-commands.js')).CHROME_HANDLERS
}
