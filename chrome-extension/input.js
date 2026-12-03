// Real input through the Chrome debugger protocol. The debugger is attached lazily and released after
// a few idle seconds so Chrome's "started debugging this browser" bar does not linger.

const IDLE_DETACH_MS = 6000
let attachedTabId = null
let detachTimer = null

chrome.debugger.onDetach.addListener((source) => {
  if (source.tabId === attachedTabId) {
    attachedTabId = null
  }
})

function scheduleDetach() {
  clearTimeout(detachTimer)
  detachTimer = setTimeout(async () => {
    if (attachedTabId !== null) {
      try {
        await chrome.debugger.detach({ tabId: attachedTabId })
      } catch {}
      attachedTabId = null
    }
  }, IDLE_DETACH_MS)
}

async function ensureDebugger(tabId) {
  if (attachedTabId === tabId) {
    return
  }
  if (attachedTabId !== null) {
    try {
      await chrome.debugger.detach({ tabId: attachedTabId })
    } catch {}
    attachedTabId = null
  }
  await chrome.debugger.attach({ tabId }, '1.3')
  attachedTabId = tabId
}

/** Runs fn(send) with the debugger attached to tabId; throws if it cannot attach (e.g. DevTools open). */
export async function withDebugger(tabId, fn) {
  await ensureDebugger(tabId)
  clearTimeout(detachTimer)
  try {
    return await fn((method, params) => chrome.debugger.sendCommand({ tabId }, method, params))
  } finally {
    scheduleDetach()
  }
}

export async function mouseClick(send, x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    buttons: 1,
    clickCount: 1
  })
  await send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    buttons: 0,
    clickCount: 1
  })
}

const NAMED_KEYS = {
  Enter: [13, 'Enter', '\r'],
  Tab: [9, 'Tab'],
  Escape: [27, 'Escape'],
  Esc: [27, 'Escape'],
  Backspace: [8, 'Backspace'],
  Delete: [46, 'Delete'],
  Space: [32, ' ', ' '],
  ArrowUp: [38, 'ArrowUp'],
  ArrowDown: [40, 'ArrowDown'],
  ArrowLeft: [37, 'ArrowLeft'],
  ArrowRight: [39, 'ArrowRight'],
  Home: [36, 'Home'],
  End: [35, 'End'],
  PageUp: [33, 'PageUp'],
  PageDown: [34, 'PageDown']
}
const MODIFIERS = { Alt: 1, Control: 2, Ctrl: 2, Meta: 4, Cmd: 4, Shift: 8 }
const EDIT_COMMANDS = { a: 'selectAll', c: 'copy', v: 'paste', x: 'cut', z: 'undo', y: 'redo' }

/** Presses "Enter", "Tab", "Control+A", "Shift+Tab", "a", ... */
export async function pressKey(send, spec) {
  const parts = String(spec)
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean)
  const main = parts.pop() || 'Enter'
  let modifiers = 0
  for (const part of parts) {
    modifiers |= MODIFIERS[part] || 0
  }
  const named = NAMED_KEYS[main]
  const single = main.length === 1 ? main : null
  const vk = named ? named[0] : single ? single.toUpperCase().charCodeAt(0) : 0
  const key = named ? named[1] : single || main
  const text = named ? named[2] : single
  const typing = modifiers === 0 || modifiers === 8
  const base = {
    key,
    code: single ? (/[a-z]/i.test(single) ? `Key${single.toUpperCase()}` : `Digit${single}`) : key,
    windowsVirtualKeyCode: vk,
    nativeVirtualKeyCode: vk,
    modifiers
  }
  const commands =
    modifiers === 2 && single ? [EDIT_COMMANDS[single.toLowerCase()]].filter(Boolean) : undefined
  await send('Input.dispatchKeyEvent', {
    ...base,
    type: typing && text ? 'keyDown' : 'rawKeyDown',
    text: typing ? text : undefined,
    commands
  })
  await send('Input.dispatchKeyEvent', { ...base, type: 'keyUp' })
}

/** Types like a person: short bursts of real text insertion, so pages see input events as they happen. */
export async function typeText(send, text) {
  if (text.length > 240) {
    await send('Input.insertText', { text })
    return
  }
  for (const ch of text) {
    await send('Input.insertText', { text: ch })
    await new Promise((resolve) => setTimeout(resolve, 18))
  }
}

export async function mouseWheel(send, x, y, deltaY) {
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY })
}
