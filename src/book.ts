import { h } from './dom'
import { Sheet, type SheetContext } from './sheet'
import type { Mark } from './types'
import { PageFlip } from './vendor/page-flip.js'

/** The flat view: the whole spread fits, pages turn with a curl. */
export class Book {
  #flip: PageFlip | undefined
  #block: HTMLElement | undefined
  #sheets: Sheet[] = []
  #filled = new Set<number>()
  #single = false

  constructor(
    private readonly host: HTMLElement,
    private readonly context: SheetContext,
    private readonly onPage: (page: number) => void,
  ) {}

  get shown(): boolean { return this.#flip !== undefined }

  show(page: number, single: boolean, animate: boolean): void {
    this.hide()
    this.#single = single
    const { source } = this.context
    const ratio = source.ratio(Math.min(2, source.pageCount))
    this.#block = h('div', { class: 'book' })
    this.host.append(this.#block)
    this.#fit(single, ratio)

    this.#sheets = Array.from({ length: source.pageCount }, (_, index) => new Sheet(index + 1, this.context, ratio))
    const flip = new PageFlip(this.#block, {
      width: 1000, height: Math.round(1000 * ratio), size: 'stretch',
      // The library shows one page when two would be narrower than minWidth.
      minWidth: single ? 5000 : 60, maxWidth: 4000, minHeight: 60, maxHeight: 8000,
      showCover: true, usePortrait: true, autoSize: false,
      drawShadow: true, maxShadowOpacity: 0.4, flippingTime: animate ? 750 : 1,
      swipeDistance: 30,
      disableFlipByClick: true, showPageCorners: false,
      startPage: page - 1,
    })
    flip.on('flip', (event) => {
      // Not while it is built, and not after it was replaced.
      if (this.#flip !== flip) return
      this.#fill()
      this.onPage(Number(event.data) + 1)
    })
    flip.loadFromHTML(this.#sheets.map(sheet => sheet.element))
    // Only now: while it loads, the library reports page 1 whatever the start is.
    this.#flip = flip
    // The library asks for space the book may not have.
    this.#block.style.minWidth = '0'
    this.#block.style.minHeight = '0'
    this.resize(single)
    this.#fill()
  }

  hide(): void {
    const flip = this.#flip
    this.#flip = undefined
    flip?.destroy()
    this.#block?.remove()
    this.#block = undefined
    this.#sheets = []
    this.#filled.clear()
  }

  /** Ends a running turn at once, so that what follows starts from a settled page. */
  settle(): void { this.#flip?.settle() }

  resize(single: boolean): void {
    const { source } = this.context
    if (this.#fit(single, source.ratio(Math.min(2, source.pageCount)))) this.#flip?.update()
  }

  go(page: number): void {
    if (!this.#flip) return
    this.#flip.settle()
    const from = this.#flip.getCurrentPageIndex()
    const to = page - 1
    if (from === to) return
    // Only the next pages are turned, everything else is a jump.
    if (Math.abs(from - to) <= (this.#single ? 1 : 2)) {
      if (to > from) this.#flip.flipNext('bottom')
      else this.#flip.flipPrev('bottom')
    } else {
      this.#flip.turnToPage(to)
    }
  }

  spot(mark: Mark): HTMLElement | undefined { return this.#sheets[mark.page - 1]?.spot(mark) }

  draw(): void {
    for (const page of this.#filled) this.#sheets[page - 1]?.drawOverlay()
  }

  /** Pages the reader can reach next are sharp, the ones around have a thumbnail. */
  #fill(): void {
    if (!this.#flip) return
    const current = this.#flip.getCurrentPageIndex() + 1
    for (const page of this.#filled) {
      if (Math.abs(page - current) > 8) {
        this.#sheets[page - 1]?.empty()
        this.#filled.delete(page)
      }
    }
    for (let distance = 0; distance <= 5; distance++) {
      for (const page of distance === 0 ? [current] : [current + distance, current - distance]) {
        const sheet = this.#sheets[page - 1]
        if (!sheet) continue
        sheet.fill(distance <= 3)
        this.#filled.add(page)
      }
    }
  }

  /**
   * The block gets the exact size of the book. The library computes positions
   * without the offset of a centred book and would miss clicks otherwise.
   */
  #fit(single: boolean, ratio: number): boolean {
    if (!this.#block) return false
    const pages = single ? 1 : 2
    const width = Math.max(80, Math.min(this.host.clientWidth, this.host.clientHeight / ratio * pages))
    const size = [`${Math.floor(width)}px`, `${Math.floor(width / pages * ratio)}px`] as const
    const { style } = this.#block
    if (style.width === size[0] && style.height === size[1]) return false
    ;[style.width, style.height] = size
    return true
  }
}
