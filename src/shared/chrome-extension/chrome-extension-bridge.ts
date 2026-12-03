import http from 'node:http'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { WebSocketServer, type WebSocket } from 'ws'
import { createChromeBridgeToken, writeChromeBridgeInfo } from './chrome-bridge-info'

export const CHROME_EXTENSION_BRIDGE_DEFAULT_PORT = 47621

type PendingRpc = {
  resolve: (value: unknown) => void
  reject: (reason: Error) => void
  timer: ReturnType<typeof setTimeout>
}

export class ChromeExtensionBridge {
  private server: http.Server | null = null
  private wss: WebSocketServer | null = null
  private extensionSocket: WebSocket | null = null
  private readonly pending = new Map<string, PendingRpc>()

  constructor(
    private readonly port: number = CHROME_EXTENSION_BRIDGE_DEFAULT_PORT,
    private readonly token: string = createChromeBridgeToken(),
    private readonly extensionDir?: string
  ) {}

  private hostAllowed(host: string | undefined): boolean {
    // Why: a rebinding page resolves its own name to 127.0.0.1; only our literal hosts are served.
    return host === `127.0.0.1:${this.port}` || host === `localhost:${this.port}`
  }

  private authorized(req: http.IncomingMessage): boolean {
    // Why: browsers always send Origin from web pages; the extension and CLI never do on /rpc.
    if (req.headers.origin !== undefined || !this.hostAllowed(req.headers.host)) {
      return false
    }
    const given = Buffer.from(String(req.headers.authorization ?? ''))
    const want = Buffer.from(`Bearer ${this.token}`)
    return given.length === want.length && timingSafeEqual(given, want)
  }

  isExtensionConnected(): boolean {
    return this.extensionSocket !== null && this.extensionSocket.readyState === 1
  }

  async start(): Promise<void> {
    if (this.server) {
      return
    }

    const server = http.createServer((req, res) => {
      if (!this.hostAllowed(req.headers.host)) {
        res.writeHead(403)
        res.end()
        return
      }

      if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(
          JSON.stringify({
            ok: true,
            port: this.port,
            extensionConnected: this.isExtensionConnected(),
            extensionDir: this.extensionDir
          })
        )
        return
      }

      if (req.method === 'POST' && req.url === '/rpc') {
        if (!this.authorized(req)) {
          res.writeHead(401, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }))
          return
        }
        const chunks: Buffer[] = []
        req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
        req.on('end', () => {
          void (async () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as {
                method?: string
                params?: Record<string, unknown>
              }
              if (!body.method) {
                res.writeHead(400, { 'content-type': 'application/json' })
                res.end(JSON.stringify({ ok: false, error: 'Missing RPC method' }))
                return
              }
              const result = await this.callExtension(body.method, body.params ?? {})
              res.writeHead(200, { 'content-type': 'application/json' })
              res.end(JSON.stringify({ ok: true, result }))
            } catch (error) {
              res.writeHead(502, { 'content-type': 'application/json' })
              res.end(
                JSON.stringify({
                  ok: false,
                  error: error instanceof Error ? error.message : String(error)
                })
              )
            }
          })()
        })
        return
      }

      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: 'Not found' }))
    })

    const wss = new WebSocketServer({
      server,
      path: '/extension',
      // Only the Chrome extension itself may connect; web pages carry http(s) origins.
      verifyClient: ({ req }) =>
        this.hostAllowed(req.headers.host) &&
        String(req.headers.origin ?? '').startsWith('chrome-extension://')
    })
    wss.on('connection', (socket) => {
      if (this.extensionSocket && this.extensionSocket !== socket) {
        try {
          this.extensionSocket.close()
        } catch {}
      }
      this.extensionSocket = socket

      socket.on('message', (data) => {
        try {
          const msg = JSON.parse(String(data)) as {
            id?: string
            ok?: boolean
            result?: unknown
            error?: string
          }
          if (!msg.id) {
            return
          }
          const entry = this.pending.get(msg.id)
          if (!entry) {
            return
          }
          this.pending.delete(msg.id)
          clearTimeout(entry.timer)
          if (msg.ok) {
            entry.resolve(msg.result)
          } else {
            entry.reject(new Error(msg.error || 'Chrome extension RPC failed'))
          }
        } catch {}
      })

      socket.on('close', () => {
        if (this.extensionSocket === socket) {
          this.extensionSocket = null
        }
      })
    })

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(this.port, '127.0.0.1', () => {
        server.off('error', reject)
        resolve()
      })
    })

    this.server = server
    this.wss = wss
    writeChromeBridgeInfo({ port: this.port, token: this.token, extensionDir: this.extensionDir })
  }

  async callExtension(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    if (!this.isExtensionConnected() || !this.extensionSocket) {
      throw new Error(
        'Vshu Chrome Extension is not connected. Load chrome-extension/ in chrome://extensions and keep Chrome open.'
      )
    }

    const id = randomUUID()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`Chrome extension RPC timed out for ${method}`))
      }, 30_000)

      this.pending.set(id, { resolve, reject, timer })
      this.extensionSocket!.send(JSON.stringify({ id, method, params }))
    })
  }

  async stop(): Promise<void> {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer)
      entry.reject(new Error('Bridge stopped'))
      this.pending.delete(id)
    }
    if (this.wss) {
      await new Promise<void>((resolve) => this.wss!.close(() => resolve()))
      this.wss = null
    }
    if (this.server) {
      await new Promise<void>((resolve) => this.server!.close(() => resolve()))
      this.server = null
    }
  }
}
