import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { CommandHandler, HandlerContext } from '../dispatch/dispatch'
import { getOptionalStringFlag } from '../arguments/flags'
import { RuntimeClientError } from '../runtime/connection/types'
import {
  CHROME_EXTENSION_BRIDGE_DEFAULT_PORT,
  ChromeExtensionBridge
} from '../../shared/chrome-extension/chrome-extension-bridge'
import { readChromeBridgeInfo } from '../../shared/chrome-extension/chrome-bridge-info'
import { installChromeExtensionFiles } from '../../shared/chrome-extension/chrome-extension-files'

function outputChromeResult(ctx: HandlerContext, result: unknown, text?: string): void {
  if (ctx.json) {
    console.log(JSON.stringify({ ok: true, result }, null, 2))
    return
  }
  console.log(text ?? JSON.stringify(result, null, 2))
}

function getBridgePort(ctx: HandlerContext): number {
  const raw = getOptionalStringFlag(ctx.flags, 'port') ?? process.env.VSHU_CHROME_BRIDGE_PORT
  const parsed = raw
    ? Number(raw)
    : (readChromeBridgeInfo()?.port ?? CHROME_EXTENSION_BRIDGE_DEFAULT_PORT)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new RuntimeClientError('invalid_argument', `Invalid --port: ${String(raw)}`)
  }
  return parsed
}

function getOptionalTabId(ctx: HandlerContext): number | undefined {
  const raw = getOptionalStringFlag(ctx.flags, 'tab')
  if (!raw) {
    return undefined
  }
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new RuntimeClientError('invalid_argument', `Invalid --tab id: ${raw}`)
  }
  return parsed
}

async function callChromeRpc(
  port: number,
  method: string,
  params: Record<string, unknown> = {}
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(`http://127.0.0.1:${port}/rpc`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${readChromeBridgeInfo()?.token ?? ''}`
      },
      body: JSON.stringify({ method, params })
    })
  } catch {
    throw new RuntimeClientError(
      'unavailable',
      `Vshu Chrome Bridge is not running on port ${port}. Start Vshu desktop or run "vshu chrome bridge".`
    )
  }
  if (response.status === 401) {
    throw new RuntimeClientError(
      'unauthorized',
      'Vshu Chrome Bridge rejected the request. Restart Vshu desktop so it can refresh its access token.'
    )
  }
  const data = (await response.json()) as { ok?: boolean; result?: unknown; error?: string }
  if (!response.ok || !data.ok) {
    throw new RuntimeClientError('rpc_error', data.error || `Chrome bridge HTTP ${response.status}`)
  }
  return data.result
}

export const CHROME_HANDLERS: Record<string, CommandHandler> = {
  'chrome status': async (ctx) => {
    const port = getBridgePort(ctx)
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`).catch(() => null)
    if (!healthRes || !healthRes.ok) {
      outputChromeResult(
        ctx,
        { bridgeRunning: false, extensionConnected: false, port },
        `Bridge not running on port ${port}. Start Vshu desktop or run "vshu chrome bridge".`
      )
      return
    }
    const health = (await healthRes.json()) as { extensionConnected?: boolean }
    if (!health.extensionConnected) {
      outputChromeResult(
        ctx,
        { bridgeRunning: true, extensionConnected: false, port },
        `Bridge running on port ${port}, waiting for Chrome Extension to connect.`
      )
      return
    }
    const result = await callChromeRpc(port, 'status')
    outputChromeResult(ctx, result)
  },

  'chrome tabs': async (ctx) => {
    const result = await callChromeRpc(getBridgePort(ctx), 'tabs')
    outputChromeResult(ctx, result)
  },

  'chrome navigate': async (ctx) => {
    const url = getOptionalStringFlag(ctx.flags, 'url')
    if (!url) {
      throw new RuntimeClientError('invalid_argument', 'Missing <url>')
    }
    const result = await callChromeRpc(getBridgePort(ctx), 'navigate', {
      url,
      tabId: getOptionalTabId(ctx)
    })
    outputChromeResult(ctx, result)
  },

  'chrome snapshot': async (ctx) => {
    const result = await callChromeRpc(getBridgePort(ctx), 'snapshot', {
      tabId: getOptionalTabId(ctx)
    })
    outputChromeResult(ctx, result)
  },

  'chrome click': async (ctx) => {
    const target = getOptionalStringFlag(ctx.flags, 'target')
    if (!target) {
      throw new RuntimeClientError('invalid_argument', 'Missing <target> (@e1, selector, or x,y)')
    }
    const coords = /^(\d+)\s*,\s*(\d+)$/.exec(target)
    const params = coords
      ? { x: Number(coords[1]), y: Number(coords[2]), tabId: getOptionalTabId(ctx) }
      : { target, tabId: getOptionalTabId(ctx) }
    const result = await callChromeRpc(getBridgePort(ctx), 'click', params)
    outputChromeResult(ctx, result)
  },

  'chrome type': async (ctx) => {
    const target = getOptionalStringFlag(ctx.flags, 'target')
    const text = getOptionalStringFlag(ctx.flags, 'text')
    if (!target || text === undefined) {
      throw new RuntimeClientError('invalid_argument', 'Usage: vshu chrome type <target> <text>')
    }
    const submit = ctx.flags.get('submit') === true
    const result = await callChromeRpc(getBridgePort(ctx), 'type', {
      target,
      text,
      submit,
      tabId: getOptionalTabId(ctx)
    })
    outputChromeResult(ctx, result)
  },

  'chrome press': async (ctx) => {
    const key = getOptionalStringFlag(ctx.flags, 'key')
    if (!key) {
      throw new RuntimeClientError('invalid_argument', 'Missing <key>')
    }
    const result = await callChromeRpc(getBridgePort(ctx), 'press', {
      key,
      tabId: getOptionalTabId(ctx)
    })
    outputChromeResult(ctx, result)
  },

  'chrome scroll': async (ctx) => {
    const direction = getOptionalStringFlag(ctx.flags, 'direction') || 'down'
    const result = await callChromeRpc(getBridgePort(ctx), 'scroll', {
      direction,
      tabId: getOptionalTabId(ctx)
    })
    outputChromeResult(ctx, result)
  },

  'chrome screenshot': async (ctx) => {
    const outArg = getOptionalStringFlag(ctx.flags, 'path')
    const result = (await callChromeRpc(getBridgePort(ctx), 'screenshot', {
      tabId: getOptionalTabId(ctx)
    })) as { dataUrl: string; title?: string; url?: string }
    const outPath = path.resolve(ctx.cwd, outArg || `vshu-chrome-${Date.now()}.png`)
    const base64 = result.dataUrl.replace(/^data:image\/png;base64,/, '')
    await fs.writeFile(outPath, Buffer.from(base64, 'base64'))
    outputChromeResult(ctx, { path: outPath, title: result.title, url: result.url }, outPath)
  },

  'chrome tab': async (ctx) => {
    const id = Number(getOptionalStringFlag(ctx.flags, 'target'))
    if (!Number.isInteger(id) || id <= 0) {
      throw new RuntimeClientError('invalid_argument', 'Usage: vshu chrome tab <tabId>')
    }
    outputChromeResult(ctx, await callChromeRpc(getBridgePort(ctx), 'switch_tab', { tabId: id }))
  },

  'chrome new-tab': async (ctx) => {
    const url = getOptionalStringFlag(ctx.flags, 'url') || 'about:blank'
    outputChromeResult(ctx, await callChromeRpc(getBridgePort(ctx), 'new_tab', { url }))
  },

  'chrome wait': async (ctx) => {
    const ms = Math.min(
      Math.max(Number(getOptionalStringFlag(ctx.flags, 'target')) || 1000, 0),
      30000
    )
    await new Promise((resolve) => setTimeout(resolve, ms))
    outputChromeResult(ctx, { waitedMs: ms })
  },

  'chrome install': async (ctx) => {
    const info = readChromeBridgeInfo()
    const dir = info?.extensionDir ?? installChromeExtensionFiles(process.cwd())
    if (!dir) {
      throw new RuntimeClientError('not_found', 'The Vshu Chrome extension files were not found.')
    }
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', 'chrome', 'chrome://extensions'], {
        detached: true,
        stdio: 'ignore'
      }).unref()
      spawn('explorer', [dir], { detached: true, stdio: 'ignore' }).unref()
    }
    outputChromeResult(
      ctx,
      { extensionDir: dir },
      `Extension folder: ${dir}
In chrome://extensions turn on Developer mode, click "Load unpacked" and pick that folder.`
    )
  },

  'chrome bridge': async (ctx) => {
    const port = getBridgePort(ctx)
    const bridge = new ChromeExtensionBridge(port)
    await bridge.start()
    process.stdout.write(
      `Vshu Chrome Extension Bridge listening on ws://127.0.0.1:${port}/extension\n`
    )
    await new Promise<void>((resolve) => {
      const stop = () => {
        void bridge.stop().finally(resolve)
      }
      process.once('SIGINT', stop)
      process.once('SIGTERM', stop)
    })
  }
}
