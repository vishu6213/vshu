import { handleRpc, overlay, setPaused } from './rpc.js'

const DEFAULT_PORT = 47621
let ws = null
let currentPort = DEFAULT_PORT
let reconnectTimer = null

async function bridgeUrl() {
  const stored = await chrome.storage.local.get(['vshuBridgePort'])
  currentPort = Number(stored.vshuBridgePort) || DEFAULT_PORT
  return `ws://127.0.0.1:${currentPort}/extension`
}

function scheduleReconnect() {
  if (reconnectTimer) {
    return
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    void connect()
  }, 2500)
}

function reply(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload))
  }
}

async function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return
  }
  try {
    const url = await bridgeUrl()
    const healthy = await fetch(`http://127.0.0.1:${currentPort}/health`)
      .then((r) => r.ok)
      .catch(() => false)
    if (!healthy) {
      scheduleReconnect()
      return
    }
    const socket = new WebSocket(url)
    ws = socket
    socket.onopen = () =>
      reply(socket, { type: 'hello', extensionVersion: chrome.runtime.getManifest().version })
    socket.onmessage = async (event) => {
      let msg
      try {
        msg = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (!msg || typeof msg.id !== 'string' || typeof msg.method !== 'string') {
        return
      }
      try {
        reply(socket, {
          id: msg.id,
          ok: true,
          result: await handleRpc(msg.method, msg.params || {})
        })
      } catch (error) {
        reply(socket, {
          id: msg.id,
          ok: false,
          error: error instanceof Error ? error.message : String(error)
        })
      }
    }
    socket.onclose = () => {
      if (ws === socket) {
        ws = null
      }
      scheduleReconnect()
    }
    socket.onerror = () => {
      try {
        socket.close()
      } catch {}
    }
  } catch {
    scheduleReconnect()
  }
}

// An open socket plus this alarm keep the MV3 service worker from sleeping mid-task.
chrome.alarms.create('vshu-keepalive', { periodInMinutes: 0.5 })
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== 'vshu-keepalive') {
    return
  }
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    void connect()
  } else {
    reply(ws, { type: 'ping' })
  }
})

chrome.runtime.onInstalled.addListener(() => void connect())
chrome.runtime.onStartup.addListener(() => void connect())

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'popup_status') {
    sendResponse({ connected: ws?.readyState === WebSocket.OPEN, port: currentPort })
  } else if (msg?.type === 'popup_reconnect') {
    try {
      ws?.close()
    } catch {}
    ws = null
    void connect()
    sendResponse({ ok: true })
  } else if (msg?.type === 'popup_test_cursor') {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
      if (tab?.id) {
        await overlay(tab.id, { type: 'vshu_cursor_move', x: 180, y: 180, label: 'Vshu ready' })
        setTimeout(
          () =>
            void overlay(tab.id, {
              type: 'vshu_cursor_click',
              x: 340,
              y: 260,
              label: 'Test click'
            }),
          420
        )
      }
      sendResponse({ ok: Boolean(tab?.id) })
    })()
    return true
  } else if (msg?.type === 'vshu_user_stop' || msg?.type === 'vshu_user_resume') {
    const stop = msg.type === 'vshu_user_stop'
    setPaused(stop)
    if (sender.tab?.id) {
      void overlay(sender.tab.id, { type: 'vshu_paused', paused: stop })
    }
    sendResponse({ ok: true, paused: stop })
  }
  return undefined
})

void connect()
