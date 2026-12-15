import type { Manifest, OutlineEntry, Word } from './types'

export class SourceError extends Error {
  constructor(readonly reason: 'load' | 'format' | 'forbidden') {
    super(`flipbook source: ${reason}`)
  }
}

const RENEW_PAUSE_MS = 30_000

/**
 * The files of one rendered PDF. `src` is the delivery address of the asset,
 * signed or not. A signature covers the path, so one address serves every file;
 * when it ran out, `renew` is asked for a fresh one, once for all waiting files.
 */
export class DocumentSource {
  manifest!: Manifest
  /** Counts the addresses, so that a failure of an old one asks for no other. */
  #version = 0
  #blocks = new Map<number, Promise<Record<string, Word[]>>>()
  #renewing: Promise<boolean> | undefined
  #renewedAt = -Infinity

  constructor(private src: string, private readonly renew?: () => Promise<string> | undefined) {}

  async load(): Promise<void> {
    const manifest = await this.#json<Manifest>({ d: 'manifest' })
    if (manifest?.format !== 1 || !Array.isArray(manifest.pages) || manifest.pages.length !== manifest.page_count || manifest.page_count < 1) {
      throw new SourceError('format')
    }
    this.manifest = manifest
  }

  get pageCount(): number { return this.manifest.page_count }

  /** Height divided by width. */
  ratio(page: number): number {
    const [w, h] = this.manifest.pages[page - 1] ?? [1, 1]
    return h / w
  }

  pageUrl(page: number): string { return this.#url({ d: 'page', n: page }) }

  thumbUrl(page: number): string { return this.#url({ d: 'thumb', n: page }) }

  outline(): Promise<OutlineEntry[]> { return this.#json<OutlineEntry[]>({ d: 'outline' }) }

  async words(page: number): Promise<Word[]> {
    const block = Math.ceil(page / this.manifest.text_block_pages)
    let loading = this.#blocks.get(block)
    if (!loading) {
      loading = this.#json<Record<string, Word[]>>({ d: 'text', n: block })
      this.#blocks.set(block, loading)
      loading.catch(() => this.#blocks.delete(block))
    }
    return (await loading)[page] ?? []
  }

  /**
   * Loads an image. When it fails, the address may have run out: it is tried
   * again with the current one, and once with a renewed one.
   */
  show(image: HTMLImageElement, address: () => string, failed?: () => void): void {
    let used = this.#version
    const load = () => {
      used = this.#version
      image.src = address()
    }
    image.addEventListener('error', () => void this.#refresh(used).then(newer => newer ? load() : failed?.()))
    load()
  }

  /** True when there is a newer address than the one that was used. */
  async #refresh(used: number): Promise<boolean> {
    if (used !== this.#version) return true
    if (this.#renewing) return this.#renewing
    // A fresh address that fails has not run out. Something else is wrong, and
    // asking the host again for every file would not help.
    if (!this.renew || Date.now() - this.#renewedAt < RENEW_PAUSE_MS) return false
    this.#renewing = (async () => {
      try {
        const src = await this.renew?.()
        if (!src) return false
        this.src = src
        this.#version++
        return true
      } catch {
        return false
      } finally {
        this.#renewedAt = Date.now()
        this.#renewing = undefined
      }
    })()
    return this.#renewing
  }

  #url(query: Record<string, string | number>): string {
    const base = typeof location === 'undefined' ? 'http://localhost' : location.href
    const url = new URL(this.src, base)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
    if (this.manifest) url.searchParams.set('v', this.manifest.revision)
    return url.href
  }

  async #json<T>(query: Record<string, string | number>): Promise<T> {
    let used = this.#version
    let response = await this.#fetch(query)
    // Twice: the address may have changed meanwhile and run out again.
    for (let attempt = 0; attempt < 2 && response.status === 403 && await this.#refresh(used); attempt++) {
      used = this.#version
      response = await this.#fetch(query)
    }
    if (response.status === 403) throw new SourceError('forbidden')
    if (!response.ok) throw new SourceError('load')
    try {
      return await response.json() as T
    } catch {
      throw new SourceError('format')
    }
  }

  async #fetch(query: Record<string, string | number>): Promise<Response> {
    try {
      return await fetch(this.#url(query))
    } catch {
      throw new SourceError('load')
    }
  }
}
