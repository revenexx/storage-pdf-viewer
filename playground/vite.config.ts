import { defineConfig, type Plugin } from 'vite'
import { drawing, manifest, outline, PAGE_COUNT, words } from './catalogue.ts'

/** Stands in for revenexx storage. docs/contract.md describes these answers. */
const sampleStorage: Plugin = {
  name: 'sample-storage',
  configureServer(server) {
    server.middlewares.use('/sample.pdf', (request, response) => {
      const query = new URL(request.url ?? '/', 'http://localhost').searchParams
      const n = Number(query.get('n'))
      const send = (type: string, body: string) => void response.setHeader('content-type', type).end(body)
      const json = (value: unknown) => send('application/json', JSON.stringify(value))
      switch (query.get('d')) {
        case 'manifest': return json(manifest)
        case 'outline': return json(outline)
        case 'page':
        case 'thumb': return send('image/svg+xml', drawing(n))
        case 'text': {
          const size = manifest.text_block_pages
          const pages = Array.from({ length: size }, (_, index) => (n - 1) * size + index + 1).filter(page => page <= PAGE_COUNT)
          return json(Object.fromEntries(pages.map(page => [page, words(page)])))
        }
        default: return void response.writeHead(404).end()
      }
    })
  },
}

export default defineConfig({ root: import.meta.dirname, plugins: [sampleStorage] })
