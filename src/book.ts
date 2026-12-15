import { PageFlip } from 'page-flip/dist/js/page-flip.module.js'
import { h } from './dom'
import { Sheet, type SheetContext } from './sheet'

/** The flat view: the whole spread fits, pages turn with a curl. */
export class Book {
  #flip: PageFlip | undefined
  #block: HTMLElement | undefined
  #sheets: Sheet[] = []
  #filled = new Set<number>()

  constructor(
    private readonly host: HTMLElement,
    private readonly context: SheetContext,
    private readonly onPage: (page: number) => void,
  ) {}

  get shown(): boolean { return this.#flip !== undefined }

  show(page: number, single: boolean, animate: boolean): void {
    this.hide()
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
      mobileScrollSupport: false, swipeDistance: 30,
      disableFlipByClick: true, showPageCorners: false,
      startPage: page - 1,
    })
    this.#flip = flip
    flip.on('flip', (event) => {
      this.#fill()
      this.onPage(Number(event.data) + 1)
    })
    flip.loadFromHTML(this.#sheets.map(sheet => sheet.element))
    this.#block.style.minWidth = '0'
    this.#block.style.minHeight = '0'
    this.resize(single)
    this.#fill()
  }

  hide(): void {
    try {
      this.#flip?.destroy()
    } catch {
      // It fails when its element is gone already.
    }
    this.#flip = undefined
    this.#block?.remove()
    this.#block = undefined
    this.#sheets = []
    this.#filled.clear()
  }

  resize(single: boolean): void {
    const { source } = this.context
    this.#fit(single, source.ratio(Math.min(2, source.pageCount)))
    this.#flip?.update()
  }

  go(page: number): void {
    if (!this.#flip) return
    const from = this.#flip.getCurrentPageIndex()
    const to = page - 1
    if (from === to) return
    if (Math.abs(from - to) <= 2) {
      if (to > from) this.#flip.flipNext('bottom')
      else this.#flip.flipPrev('bottom')
    } else {
      this.#flip.turnToPage(to)
      this.#fill()
      this.onPage(this.#flip.getCurrentPageIndex() + 1)
    }
  }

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
  #fit(single: boolean, ratio: number): void {
    if (!this.#block) return
    const pages = single ? 1 : 2
    const width = Math.max(80, Math.min(this.host.clientWidth, this.host.clientHeight / ratio * pages))
    this.#block.style.width = `${Math.floor(width)}px`
    this.#block.style.height = `${Math.floor(width / pages * ratio)}px`
  }
}
