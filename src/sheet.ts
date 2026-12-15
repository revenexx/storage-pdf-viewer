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

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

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
  #sharp = false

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
      const { source, pageLabel } = this.context
      const image = h('img', { alt: pageLabel(this.page), draggable: 'false', decoding: 'async' })
      source.show(image, () => source.thumbUrl(this.page), () => { image.src = PIXEL })
      this.#image = image
      this.#overlay = h('div', { class: 'overlay' })
      this.#box.append(image, this.#overlay)
      this.drawOverlay()
    }
    if (sharp && !this.#sharp) {
      this.#sharp = true
      const { source } = this.context
      const image = this.#image
      // Swap when it is there: the thumbnail stays visible until then, and
      // after a failure. The next visit tries again.
      const loader = new Image()
      loader.addEventListener('load', () => { if (this.#image === image) image.src = loader.src })
      source.show(loader, () => source.pageUrl(this.page), () => { if (this.#image === image) this.#sharp = false })
    }
  }

  empty(): void {
    this.#box.replaceChildren()
    this.#image = undefined
    this.#overlay = undefined
    this.#sharp = false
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
