import { h, place } from './dom'
import type { DocumentSource } from './source'
import type { Mark, Rect } from './types'

export interface SheetContext {
  source: DocumentSource
  marks: (page: number) => Mark[]
  hits: (page: number) => { rect: Rect, active: boolean }[]
  label: (mark: Mark) => string
  pageLabel: (page: number) => string
  target: () => string | null
}

/**
 * One page: thumbnail first, then the full image, marks on top. The content is
 * made when the page comes near and dropped when it is far, so a document of
 * 600 pages stays light.
 */
export class Sheet {
  readonly element: HTMLElement
  readonly #box: HTMLElement
  #image: HTMLImageElement | undefined
  #overlay: HTMLElement | undefined
  /** The full image was asked for. */
  #sharp = false
  #loaded = false

  constructor(readonly page: number, private readonly context: SheetContext, bookRatio?: number) {
    this.#box = h('div', { class: 'sheet__box' })
    this.element = h('div', { 'class': 'sheet', 'data-page': page }, this.#box)
    if (bookRatio !== undefined) {
      // A page of another format is centred in the book's page.
      const ratio = context.source.ratio(page) / bookRatio
      this.#box.style.width = `${Math.min(1, 1 / ratio) * 100}%`
      this.#box.style.height = `${Math.min(1, ratio) * 100}%`
    }
  }

  get box(): HTMLElement { return this.#box }

  fill(sharp: boolean): void {
    if (!this.#image) {
      const image = h('img', { alt: this.context.pageLabel(this.page), draggable: 'false', decoding: 'async' })
      this.#image = image
      this.#overlay = h('div', { class: 'overlay' })
      this.#box.append(image, this.#overlay)
      this.drawOverlay()
      // It may arrive after the full image, when its address had to be renewed.
      this.#load(source => source.thumbUrl(this.page), (url) => { if (!this.#loaded) image.src = url })
    }
    if (sharp && !this.#sharp) {
      this.#sharp = true
      this.#load(source => source.pageUrl(this.page), (url) => {
        this.#loaded = true
        if (this.#image) this.#image.src = url
      }, () => { this.#sharp = false })
    }
  }

  /**
   * Loads aside, so that the page only ever shows an image that is there: the
   * thumbnail until the full one has come, and still after a failure. The next
   * visit tries again.
   */
  #load(address: (source: SheetContext['source']) => string, done: (url: string) => void, failed?: () => void): void {
    const { source } = this.context
    const image = this.#image
    const loader = new Image()
    loader.addEventListener('load', () => { if (this.#image === image) done(loader.src) })
    source.show(loader, () => address(source), () => { if (this.#image === image) failed?.() })
  }

  empty(): void {
    this.#box.replaceChildren()
    this.#image = undefined
    this.#overlay = undefined
    this.#sharp = this.#loaded = false
  }

  drawOverlay(): void {
    if (!this.#overlay) return
    const target = this.context.target()
    const root = this.#overlay.getRootNode()
    const focused = root instanceof ShadowRoot && this.#overlay.contains(root.activeElement) ? markOf(root.activeElement) : undefined
    this.#overlay.replaceChildren(
      ...this.context.hits(this.page).map(({ rect, active }) => {
        const hit = h('i', { class: active ? 'hit hit--active' : 'hit' })
        place(hit, rect, 0.002)
        return hit
      }),
      ...this.context.marks(this.page).map((mark) => {
        // Not a <button>: the flip library ignores a swipe that starts on one.
        const spot = h('span', {
          'class': `mark${mark.sku === target ? ' mark--target' : ''}${mark.unknown ? ' mark--unknown' : ''}`,
          'role': 'button', 'tabindex': 0, 'data-sku': mark.sku, 'aria-label': this.context.label(mark),
        })
        ;(spot as HTMLElement & { mark?: Mark }).mark = mark
        place(spot, mark, 0.0025)
        return spot
      }),
    )
    if (focused) this.spot(focused)?.focus({ preventScroll: true })
  }

  /** The element of a mark, also after the host has set its marks again. */
  spot(mark: Mark): HTMLElement | undefined {
    return [...this.#overlay?.querySelectorAll<HTMLElement>('.mark') ?? []].find((element) => {
      const other = markOf(element)
      return other?.sku === mark.sku && other.x === mark.x && other.y === mark.y
    })
  }
}

export function markOf(target: EventTarget | null): Mark | undefined {
  const element = target instanceof Element ? target.closest('.mark') : null
  return (element as (Element & { mark?: Mark }) | null)?.mark
}
