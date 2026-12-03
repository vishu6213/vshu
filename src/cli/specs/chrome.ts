import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

const CHROME_FLAGS = [...GLOBAL_FLAGS, 'tab', 'port']

export const CHROME_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['chrome', 'status'],
    summary: 'Check Vshu Chrome Extension connection status',
    usage: 'vshu chrome status [--port <n>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'port']
  },
  {
    path: ['chrome', 'tabs'],
    summary: 'List open tabs in Google Chrome',
    usage: 'vshu chrome tabs [--port <n>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'port']
  },
  {
    path: ['chrome', 'navigate'],
    summary: 'Navigate active Chrome tab to a URL',
    usage: 'vshu chrome navigate <url> [--tab <id>] [--port <n>] [--json]',
    allowedFlags: [...CHROME_FLAGS, 'url'],
    positionalArgs: ['url']
  },
  {
    path: ['chrome', 'snapshot'],
    summary: 'List interactive elements (@e1, @e2...) in the active Chrome tab',
    usage: 'vshu chrome snapshot [--tab <id>] [--port <n>] [--json]',
    allowedFlags: CHROME_FLAGS
  },
  {
    path: ['chrome', 'click'],
    summary: 'Click an element (@e1, CSS selector, or x,y) in Chrome with live cursor',
    usage: 'vshu chrome click <target> [--tab <id>] [--port <n>] [--json]',
    allowedFlags: [...CHROME_FLAGS, 'target'],
    positionalArgs: ['target']
  },
  {
    path: ['chrome', 'type'],
    summary: 'Type text into an element (@e1 or CSS selector) in Chrome',
    usage: 'vshu chrome type <target> <text> [--submit] [--tab <id>] [--port <n>] [--json]',
    allowedFlags: [...CHROME_FLAGS, 'target', 'text', 'submit'],
    positionalArgs: ['target', 'text']
  },
  {
    path: ['chrome', 'press'],
    summary: 'Press a key (Enter, Tab, Escape, Backspace) in Chrome',
    usage: 'vshu chrome press <key> [--tab <id>] [--port <n>] [--json]',
    allowedFlags: [...CHROME_FLAGS, 'key'],
    positionalArgs: ['key']
  },
  {
    path: ['chrome', 'scroll'],
    summary: 'Scroll the active Chrome tab (up|down|top|bottom)',
    usage: 'vshu chrome scroll [direction] [--tab <id>] [--port <n>] [--json]',
    allowedFlags: [...CHROME_FLAGS, 'direction'],
    positionalArgs: ['direction']
  },
  {
    path: ['chrome', 'screenshot'],
    summary: 'Capture PNG screenshot of the active Chrome tab',
    usage: 'vshu chrome screenshot [outPath] [--tab <id>] [--port <n>] [--json]',
    allowedFlags: [...CHROME_FLAGS, 'path'],
    positionalArgs: ['path']
  },
  {
    path: ['chrome', 'tab'],
    summary: 'Switch Chrome to the tab with this id (see "chrome tabs")',
    usage: 'vshu chrome tab <tabId> [--port <n>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'port', 'target'],
    positionalArgs: ['target']
  },
  {
    path: ['chrome', 'new-tab'],
    summary: 'Open a new Chrome tab (optionally at a URL)',
    usage: 'vshu chrome new-tab [url] [--port <n>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'port', 'url'],
    positionalArgs: ['url']
  },
  {
    path: ['chrome', 'wait'],
    summary: 'Pause for a number of milliseconds (max 30000) between Chrome steps',
    usage: 'vshu chrome wait [ms] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'target'],
    positionalArgs: ['target']
  },
  {
    path: ['chrome', 'install'],
    summary: 'Show and open the Vshu Chrome extension folder to load in chrome://extensions',
    usage: 'vshu chrome install [--json]',
    allowedFlags: [...GLOBAL_FLAGS]
  },
  {
    path: ['chrome', 'bridge'],
    summary: 'Run standalone Chrome extension bridge server in this terminal',
    usage: 'vshu chrome bridge [--port <n>]',
    allowedFlags: [...GLOBAL_FLAGS, 'port']
  }
]
