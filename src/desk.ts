import { h, place } from './dom'
import { Sheet, type SheetContext } from './sheet'
import type { Mark, Rect } from './types'

/** The enlarged view: the open pages in a scrollable area, with text to select. */
export class Desk {
  #scroller: HTMLElement | undefined
  #sheets: Sheet[] = []
  #pages: number[] = []
  #stopDrawing: (() => void) | undefined

  constructor(
    private readonly host: HTMLElement,
    private readonly context: SheetContext,
    private readonly onDraw: ((page: number, rect: Rect) => void) | undefined,
  ) {}

  get shown(): boolean { return this.#scroller !== undefined }

  show(pages: number[], zoom: number): void {
    if (this.#pages.join() !== pages.join() || !this.#scroller) {
      this.hide()
      this.#pages = pages
      this.#sheets = pages.map(page => new Sheet(page, this.context))
      const row = h('div', { class: 'desk__row' }, ...this.#sheets.map(sheet => sheet.element))
      this.#scroller = h('div', { class: 'desk', tabindex: -1 }, row)
      this.host.append(this.#scroller)
      for (const sheet of this.#sheets) {
        sheet.fill(true)
        if (this.onDraw) this.#drawable(sheet)
        else void this.#text(sheet)
      }
      this.#pan()
    }
    this.zoom(zoom)
  }

  hide(): void {
    this.#stopDrawing?.()
    this.#scroller?.remove()
    this.#scroller = undefined
    this.#sheets = []
    this.#pages = []
  }

  /** Keeps the point in the middle where it is. */
  zoom(zoom: number): void {
    const scroller = this.#scroller
    if (!scroller) return
    const across = (scroller.scrollLeft + scroller.clientWidth / 2) / (scroller.scrollWidth || 1)
    const down = (scroller.scrollTop + scroller.clientHeight / 2) / (scroller.scrollHeight || 1)
    const ratios = this.#pages.map(page => this.context.source.ratio(page))
    // All pages get one height, so the widths follow from the formats.
    const widthPerHeight = ratios.reduce((sum, ratio) => sum + 1 / ratio, 0)
    const height = Math.min(this.host.clientHeight, this.host.clientWidth / widthPerHeight) * zoom
    this.#sheets.forEach((sheet, index) => {
      sheet.element.style.height = `${height}px`
      sheet.element.style.width = `${height / (ratios[index] as number)}px`
    })
    scroller.classList.toggle('desk--zoomed', zoom > 1)
    scroller.style.setProperty('--sheet-height', `${height}px`)
    scroller.scrollLeft = across * scroller.scrollWidth - scroller.clientWidth / 2
    scroller.scrollTop = down * scroller.scrollHeight - scroller.clientHeight / 2
  }

  spot(mark: Mark): HTMLElement | undefined { return this.#sheets.find(sheet => sheet.page === mark.page)?.spot(mark) }

  draw(): void { for (const sheet of this.#sheets) sheet.drawOverlay() }

  reveal(page: number, rect: Rect): void {
    const sheet = this.#sheets.find(candidate => candidate.page === page)
    if (!sheet || !this.#scroller) return
    this.#scroller.scrollTop = sheet.element.offsetTop + rect.y * sheet.element.offsetHeight - this.#scroller.clientHeight / 2
    this.#scroller.scrollLeft = sheet.element.offsetLeft + rect.x * sheet.element.offsetWidth - this.#scroller.clientWidth / 2
  }

  async #text(sheet: Sheet): Promise<void> {
    const words = await this.context.source.words(sheet.page).catch(() => [])
    if (!words.length || !this.#sheets.includes(sheet)) return
    const layer = h('div', { class: 'text' })
    for (const [x, y, w, height, text] of words) {
      const word = h('span', {}, `${text} `)
      place(word, { x, y, w, h: height })
      word.style.fontSize = `calc(var(--sheet-height) * ${height * 0.8})`
      layer.append(word)
    }
    sheet.box.querySelector('.overlay')?.before(layer)
  }

  /** Drag on the paper scrolls with a mouse; on a word it selects text. */
  #pan(): void {
    const scroller = this.#scroller
    if (!scroller || this.onDraw) return
    scroller.addEventListener('pointerdown', (down) => {
      if (down.pointerType !== 'mouse' || down.button !== 0 || (down.target as Element).closest('.mark, .text span')) return
      const { scrollLeft, scrollTop } = scroller
      const move = (event: PointerEvent) => {
        scroller.scrollLeft = scrollLeft - (event.clientX - down.clientX)
        scroller.scrollTop = scrollTop - (event.clientY - down.clientY)
      }
      const stop = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', stop)
        scroller.classList.remove('desk--panning')
      }
      scroller.classList.add('desk--panning')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', stop)
      down.preventDefault()
    })
  }

  /** Editing: drag on the page draws the rectangle of a new mark. */
  #drawable(sheet: Sheet): void {
    const box = sheet.box
    box.classList.add('sheet__box--draw')
    box.addEventListener('pointerdown', (down) => {
      if (down.button !== 0 || !down.isPrimary || this.#stopDrawing || (down.target as Element).closest('.mark')) return
      const bounds = box.getBoundingClientRect()
      const at = (event: PointerEvent) => [
        Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
        Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)),
      ] as const
      const [startX, startY] = at(down)
      const frame = h('i', { class: 'draft' })
      box.append(frame)
      let rect: Rect = { x: startX, y: startY, w: 0, h: 0 }
      const move = (event: PointerEvent) => {
        if (event.pointerId !== down.pointerId) return
        const [x, y] = at(event)
        rect = { x: Math.min(x, startX), y: Math.min(y, startY), w: Math.abs(x - startX), h: Math.abs(y - startY) }
        place(frame, rect)
      }
      const end = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', stop)
        window.removeEventListener('pointercancel', stop)
        window.removeEventListener('pointerdown', second)
        frame.remove()
        this.#stopDrawing = undefined
      }
      // A second finger means zooming, and another page ends the drawing too.
      const second = (event: PointerEvent) => { if (event.pointerId !== down.pointerId) end() }
      const stop = (event: PointerEvent) => {
        if (event.pointerId !== down.pointerId) return
        end()
        // A click without a drag is no mark.
        if (event.type === 'pointerup' && rect.w * bounds.width >= 6 && rect.h * bounds.height >= 4) this.onDraw?.(sheet.page, rect)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', stop)
      window.addEventListener('pointercancel', stop)
      window.addEventListener('pointerdown', second, true)
      this.#stopDrawing = end
      down.preventDefault()
    })
  }
}
