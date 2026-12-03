import * as page from './page-scripts.js'
import { withDebugger, mouseClick, pressKey, typeText, mouseWheel } from './input.js'

const refSelectors = new Map()
let paused = false

export function setPaused(value) {
  paused = value
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

chrome.tabs.onRemoved.addListener((tabId) => {
  for (const key of refSelectors.keys()) {
    if (key.startsWith(`${tabId}:`)) {
      refSelectors.delete(key)
    }
  }
})

async function getTargetTab(tabId) {
  if (typeof tabId === 'number') {
    return await chrome.tabs.get(tabId)
  }
  const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  if (!active) {
    throw new Error('No active Chrome tab found. Open a normal web page tab first.')
  }
  return active
}

export async function overlay(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, message)
    return
  } catch {}
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['cursor-overlay.js'] })
    await chrome.tabs.sendMessage(tabId, message)
  } catch {
    // chrome:// pages and the Web Store cannot host the overlay; automation still proceeds.
  }
}

async function run(tabId, func, ...args) {
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func, args })
    return res?.result
  } catch (error) {
    throw new Error(
      `Cannot control this page (${error instanceof Error ? error.message : String(error)}). ` +
        'Browser-internal pages (chrome://, Web Store) are off limits; open a normal website tab.'
    )
  }
}

function selectorFor(tabId, target) {
  if (typeof target !== 'string' || !target) {
    throw new Error('Missing target')
  }
  if (!target.startsWith('@')) {
    return target
  }
  const selector = refSelectors.get(`${tabId}:${target}`)
  if (!selector) {
    throw new Error(
      `Unknown ref ${target}. Run "vshu chrome snapshot" first, then use its @e refs.`
    )
  }
  return selector
}

async function locate(tabId, target) {
  const selector = selectorFor(tabId, target)
  const info = await run(tabId, page.pageLocate, selector)
  if (!info) {
    throw new Error(`Element not found: ${target}. The page may have changed; snapshot again.`)
  }
  return { selector, info }
}

async function waitForLoad(tabId, timeoutMs) {
  await new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener)
      clearTimeout(timer)
      resolve()
    }
    const listener = (id, changeInfo) => {
      if (id === tabId && changeInfo.status === 'complete') {
        done()
      }
    }
    const timer = setTimeout(done, timeoutMs)
    chrome.tabs.onUpdated.addListener(listener)
  })
}

function normalizeUrl(raw) {
  const url = String(raw).trim()
  return /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`
}

const tabInfo = (t) => ({
  id: t.id,
  windowId: t.windowId,
  active: t.active,
  title: t.title,
  url: t.url
})

const methods = {
  async status() {
    const tabs = await chrome.tabs.query({ lastFocusedWindow: true })
    const active = tabs.find((t) => t.active) || tabs[0] || null
    return {
      connected: true,
      paused,
      tabCount: tabs.length,
      activeTab: active ? tabInfo(active) : null
    }
  },

  async tabs() {
    return (await chrome.tabs.query({})).map(tabInfo)
  },

  async switch_tab(params) {
    const tab = await chrome.tabs.update(Number(params.tabId), { active: true })
    if (tab.windowId) {
      await chrome.windows.update(tab.windowId, { focused: true })
    }
    return tabInfo(tab)
  },

  async new_tab(params) {
    const tab = await chrome.tabs.create({
      url: normalizeUrl(params.url || 'about:blank'),
      active: true
    })
    await waitForLoad(tab.id, 15000)
    return tabInfo(await chrome.tabs.get(tab.id))
  },

  async navigate(params) {
    const tab = await getTargetTab(params.tabId)
    await overlay(tab.id, { type: 'vshu_status', label: 'Navigating' })
    await chrome.tabs.update(tab.id, { url: normalizeUrl(params.url) })
    await waitForLoad(tab.id, 20000)
    return tabInfo(await chrome.tabs.get(tab.id))
  },

  async snapshot(params) {
    const tab = await getTargetTab(params.tabId)
    const result = await run(tab.id, page.pageSnapshot)
    for (const key of refSelectors.keys()) {
      if (key.startsWith(`${tab.id}:`)) {
        refSelectors.delete(key)
      }
    }
    for (const item of result.elements) {
      refSelectors.set(`${tab.id}:${item.ref}`, item.selector)
    }
    return {
      tabId: tab.id,
      ...result,
      elements: result.elements.map(({ selector: _selector, ...rest }) => rest)
    }
  },

  async click(params) {
    const tab = await getTargetTab(params.tabId)
    let { x, y } = params
    let rect = null
    let label = 'Click'
    let selector = null
    if (params.target) {
      const found = await locate(tab.id, params.target)
      selector = found.selector
      ;({ x, y, rect } = found.info)
      label = found.info.text || found.info.tag || 'Click'
    }
    if (typeof x !== 'number' || typeof y !== 'number') {
      throw new Error('Missing click target or x,y coordinates')
    }
    await overlay(tab.id, { type: 'vshu_cursor_move', x, y, label, rect })
    await sleep(340)
    await overlay(tab.id, { type: 'vshu_cursor_click', x, y, label, rect })
    try {
      await withDebugger(tab.id, (send) => mouseClick(send, x, y))
    } catch {
      await run(tab.id, page.pageFallbackClick, selector, x, y)
    }
    return { clicked: true, x, y, label }
  },

  async type(params) {
    const tab = await getTargetTab(params.tabId)
    const text = String(params.text ?? '')
    let point = null
    let selector = null
    if (params.target) {
      const found = await locate(tab.id, params.target)
      selector = found.selector
      point = found.info
      await overlay(tab.id, {
        type: 'vshu_cursor_move',
        x: point.x,
        y: point.y,
        label: 'Typing',
        rect: point.rect
      })
      await sleep(320)
      await overlay(tab.id, {
        type: 'vshu_cursor_click',
        x: point.x,
        y: point.y,
        label: 'Typing',
        rect: point.rect
      })
    } else {
      await overlay(tab.id, { type: 'vshu_status', label: 'Typing' })
    }
    try {
      await withDebugger(tab.id, async (send) => {
        if (point) {
          await mouseClick(send, point.x, point.y)
        }
        if (params.clear !== false) {
          await pressKey(send, 'Control+A')
        }
        if (text) {
          await typeText(send, text)
        } else if (params.clear !== false) {
          await pressKey(send, 'Backspace')
        }
        if (params.submit) {
          await pressKey(send, 'Enter')
        }
      })
    } catch {
      if (!selector) {
        throw new Error('Could not type: no target and the page refused debugger input.')
      }
      await run(tab.id, page.pageFallbackType, selector, text)
    }
    return { typed: true, length: text.length }
  },

  async press(params) {
    const tab = await getTargetTab(params.tabId)
    const key = String(params.key || 'Enter')
    await overlay(tab.id, { type: 'vshu_status', label: `Key ${key}` })
    await withDebugger(tab.id, (send) => pressKey(send, key))
    return { pressed: key }
  },

  async scroll(params) {
    const tab = await getTargetTab(params.tabId)
    const direction = String(params.direction || 'down')
    const view = await run(tab.id, page.pageViewport)
    const cx = Math.round(view.width / 2)
    const cy = Math.round(view.height / 2)
    await overlay(tab.id, { type: 'vshu_cursor_move', x: cx, y: cy, label: `Scroll ${direction}` })
    if (direction === 'top' || direction === 'bottom') {
      await run(tab.id, page.pageScrollTo, direction)
    } else {
      const delta = (direction === 'up' ? -1 : 1) * Math.round(view.height * 0.8)
      try {
        await withDebugger(tab.id, (send) => mouseWheel(send, cx, cy, delta))
      } catch {
        await run(tab.id, page.pageScrollBy, delta)
      }
    }
    await sleep(380)
    const after = await run(tab.id, page.pageViewport)
    return { scrolled: direction, scrollY: after.scrollY }
  },

  async screenshot(params) {
    const tab = await getTargetTab(params.tabId)
    if (!tab.active) {
      await chrome.tabs.update(tab.id, { active: true })
      await sleep(180)
    }
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' })
    return { tabId: tab.id, title: tab.title, url: tab.url, dataUrl }
  }
}

export async function handleRpc(method, params) {
  const fn = methods[method === 'ping' ? 'status' : method]
  if (!fn) {
    throw new Error(`Unknown method: ${method}`)
  }
  if (paused && method !== 'status' && method !== 'ping' && method !== 'tabs') {
    throw new Error(
      'The user paused Vshu browser control. Ask them to press Resume in the page badge.'
    )
  }
  return await fn(params)
}
