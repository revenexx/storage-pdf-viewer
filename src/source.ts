import type { Manifest, OutlineEntry, Word } from './types'

export class SourceError extends Error {
  constructor(readonly reason: 'load' | 'format' | 'forbidden') {
    super(`flipbook source: ${reason}`)
  }
}

/**
 * The files of one rendered PDF. `src` is the delivery address of the asset,
 * signed or not. A signature covers the path, so one address serves every file;
 * when it ran out, `renew` is asked for a fresh one, once for all waiting files.
 */
export class DocumentSource {
  manifest!: Manifest
  #blocks = new Map<number, Promise<Record<string, Word[]>>>()
  #renewing: Promise<void> | undefined

  constructor(private src: string, private readonly renew?: () => Promise<string>) {}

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

  /** An image failed: get a fresh address if the old one can have run out. */
  async refresh(): Promise<boolean> {
    if (!this.renew) return false
    this.#renewing ??= this.renew()
      .then((src) => { this.src = src })
      .finally(() => { this.#renewing = undefined })
    try {
      await this.#renewing
      return true
    } catch {
      return false
    }
  }

  #url(query: Record<string, string | number>): string {
    const base = typeof location === 'undefined' ? 'http://localhost' : location.href
    const url = new URL(this.src, base)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
    if (this.manifest) url.searchParams.set('v', this.manifest.revision)
    return url.href
  }

  async #json<T>(query: Record<string, string | number>): Promise<T> {
    let response = await this.#fetch(query)
    if (response.status === 403 && await this.refresh()) response = await this.#fetch(query)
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
