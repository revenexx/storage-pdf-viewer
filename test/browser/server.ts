import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { build } from 'vite'

/** Answers like storage does for a rendered PDF, and can be told to fail. */
export class FakeStorage {
  /** The only signature that is accepted; null accepts all. */
  signature: string | null = null
  brokenPage = 0
  brokenThumb = 0
  requests: string[] = []
  brokenText = false
  base = ''
  #server: Server | undefined

  async start(): Promise<void> {
    const output = await build({
      logLevel: 'silent', configFile: false,
      build: { write: false, minify: false, lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'viewer' } },
    })
    const chunk = (Array.isArray(output) ? output : [output]).flatMap(result => 'output' in result ? result.output : []).find(file => file.type === 'chunk')
    const viewer = chunk?.type === 'chunk' ? chunk.code : ''
    this.#server = createServer((request, response) => {
      const url = new URL(request.url ?? '/', 'http://localhost')
      const send = (status: number, type = 'text/plain', body = '') => response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
      if (url.pathname === '/viewer.js') return send(200, 'text/javascript', viewer)
      const kind = url.searchParams.get('d')
      const n = Number(url.searchParams.get('n'))
      if (!kind) {
        return send(200, 'text/html', '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><body style="margin:0"><div id="box" style="height:600px"></div><div style="height:3000px">below</div>')
      }
      if (kind === 'thumb' && n === this.brokenThumb) return send(500)
      if (this.signature !== null && url.searchParams.get('signature') !== this.signature) return send(403)
      this.requests.push(`${kind}${n || ''}`)
      const pages = Number(/(\d+)\.pdf$/.exec(url.pathname)?.[1])
      const json = (value: unknown) => send(200, 'application/json', JSON.stringify(value))
      if (kind === 'manifest') return json({ format: 1, revision: 'r1', page_count: pages, text_block_pages: 20, pages: Array.from({ length: pages }, () => [595, 842]) })
      if (kind === 'outline') return json([{ title: 'Chapter', level: 0, page: 3 }])
      if (kind === 'text') {
        if (this.brokenText) return send(500)
        return json(Object.fromEntries(Array.from({ length: 20 }, (_, index) => (n - 1) * 20 + index + 1).map(page => [page, [[0.3, 0.1, 0.1, 0.02, `Nr${page}`]]])))
      }
      if (kind === 'page' && n === this.brokenPage) return send(500)
      return send(200, 'image/svg+xml', `<svg xmlns="http://www.w3.org/2000/svg" width="595" height="842"><rect width="595" height="842" fill="#fff"/><text x="200" y="400" font-size="120">${n}</text></svg>`)
    })
    await new Promise<void>(resolve => this.#server?.listen(0, '127.0.0.1', resolve))
    this.base = `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`
  }

  stop(): void { this.#server?.close() }
}
