/**
 * `@revenexx/storage-pdf-viewer`
 *
 * `<rx-flipbook>` shows a PDF that revenexx storage has rendered
 * (`POST /v1/assets/{id}/document`). It loads page images, words and the table
 * of contents, never the PDF.
 *
 * It knows nothing about products or carts. The host page passes marks and
 * articles in and reacts to events.
 *
 * @example
 * <rx-flipbook src="https://shop.example.com/cdn/catalogues/2027.pdf" page="50" lang="de"></rx-flipbook>
 */
import { Book } from './book'
import { Desk } from './desk'
import { h, icon, type IconName } from './dom'
import { messages, type Messages } from './i18n'
import { findOnPage, type Hit } from './search'
import { markOf, type SheetContext } from './sheet'
import { DocumentSource, SourceError } from './source'
import { css } from './styles'
import type { Article, ArticleAction, CartLine, FlipbookEvents, Mark, OutlineEntry } from './types'

export { findOnPage, normalize } from './search'
export type { Article, ArticleAction, CartLine, FlipbookEvents, Manifest, Mark, OutlineEntry, Rect, Word } from './types'

export const TAG_NAME = 'rx-flipbook'

const ZOOMS = [1, 1.5, 2, 3, 4]
const NARROW = 760
type Tab = 'pages' | 'contents' | 'search' | 'saved'
type ListPosition = 'right' | 'bottom'
const LIST_POSITION_KEY = 'rx-flipbook:list-position'
type Reason = FlipbookEvents['error']['reason']

type Listener<K extends keyof FlipbookEvents> = (this: RxFlipbook, event: CustomEvent<FlipbookEvents[K]>) => unknown

/** The events of the viewer with their details, next to those of every element. */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface RxFlipbook {
  addEventListener<K extends keyof FlipbookEvents>(type: K, listener: Listener<K>, options?: boolean | AddEventListenerOptions): void
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: HTMLElement, event: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void
}

/** Lets the module be imported on a server, where there is no HTMLElement. */
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class RxFlipbook extends Base {
  static readonly observedAttributes = ['src', 'page', 'mode', 'flip', 'lang', 'target', 'editable', 'list-position']

  /** Asked for a fresh `src` when a signed address ran out. */
  declare renewSrc: (() => Promise<string>) | undefined
  /** Builds the link a reader copies. Default: this page with `#p=`, which the viewer reads. */
  declare linkFor: ((page: number) => string) | undefined

  #root: ShadowRoot
  #source: DocumentSource | undefined
  #outline: Promise<OutlineEntry[]> | undefined
  #book!: Book
  #desk!: Desk
  #resize: ResizeObserver | undefined
  #size = ''
  #wasNarrow = false
  #reported = ''
  #started = false
  #run = 0

  #page = 1
  #single: boolean | undefined
  #zoom = 1
  #tab: Tab = 'pages'
  #side = false
  #list = true
  #marks = new Map<number, Mark[]>()
  #articles: Record<string, Article> = {}
  #actions: ArticleAction[] = []
  #listAt: ListPosition | undefined
  #hits: Hit[] = []
  #hit = -1
  #query = ''
  #searchRun = 0
  #searchFailed = false
  #saved: number[] = []
  #ui: Record<string, HTMLElement> = {}
  #popMark: Mark | undefined
  #toast: ReturnType<typeof setTimeout> | undefined

  constructor() {
    super()
    this.#root = this.attachShadow({ mode: 'open' })
  }

  // ---- public ---------------------------------------------------------------

  /** All marks of the document. Positions are relative to the page. */
  get marks(): Mark[] { return [...this.#marks.values()].flat() }
  set marks(marks: Mark[]) {
    this.#marks = new Map()
    for (const mark of marks ?? []) {
      const list = this.#marks.get(mark.page)
      if (list) list.push(mark)
      else this.#marks.set(mark.page, [mark])
    }
    this.#redraw()
  }

  /** Articles by number. May grow while the reader turns pages. */
  get articles(): Record<string, Article> { return this.#articles }
  set articles(articles: Record<string, Article>) {
    const before = this.#articles
    this.#articles = articles ?? {}
    this.#redraw()
    const mark = this.#popMark
    if (mark && JSON.stringify(before[mark.sku]) !== JSON.stringify(this.#articles[mark.sku])) this.#refreshPop(mark)
  }

  /** Further choices for an article, in its box and on request in the list. Chosen, they arrive as `article-action`. */
  get actions(): ArticleAction[] { return this.#actions }
  set actions(actions: ArticleAction[]) {
    this.#actions = Array.isArray(actions) ? actions.filter(action => action && typeof action.id === 'string' && typeof action.label === 'string') : []
    this.#drawAllActions()
    this.#drawList()
    const mark = this.#popMark
    if (mark) this.#refreshPop(mark)
  }

  get page(): number { return this.#page }
  set page(page: number) { this.goTo(page) }

  // The attributes as properties, so a framework that sets properties (Vue,
  // React 19, lit) reaches them too. Each one only writes its attribute.
  get src(): string { return this.getAttribute('src') ?? '' }
  set src(src: string) { this.#reflect('src', src) }
  get mode(): string { return this.getAttribute('mode') ?? 'spread' }
  set mode(mode: string) { this.#reflect('mode', mode) }
  get flip(): string { return this.getAttribute('flip') ?? 'on' }
  set flip(flip: string) { this.#reflect('flip', flip) }
  get target(): string { return this.getAttribute('target') ?? '' }
  set target(target: string) { this.#reflect('target', target) }
  get editable(): boolean { return this.#editable }
  set editable(editable: boolean) { this.toggleAttribute('editable', Boolean(editable)) }
  /** Where the article list stands: `right` or `bottom`. The reader can switch it; the choice is kept. */
  get listPosition(): ListPosition { return this.#listPosition() }
  set listPosition(position: ListPosition) { this.#reflect('list-position', position) }

  #reflect(name: string, value: string | null | undefined): void {
    if (value === null || value === undefined || value === '') this.removeAttribute(name)
    else this.setAttribute(name, String(value))
  }

  get pageCount(): number { return this.#source?.manifest?.page_count ?? 0 }

  /** The pages that are open, one or two. */
  get pages(): number[] {
    if (this.#isSingle() || this.#page === 1 || !this.#source) return [this.#page]
    const left = this.#page - this.#page % 2
    return left + 1 <= this.pageCount ? [left, left + 1] : [left]
  }

  goTo(page: number): void {
    if (!Number.isFinite(page)) return
    const to = Math.min(Math.max(1, Math.round(page)), this.pageCount || Math.max(1, page))
    if (!this.#source) {
      this.#page = to
      return
    }
    // A host that keeps the page in its address or state sends back what it was
    // told. That must not end the next turn, which may be running already.
    if (!this.pages.includes(to)) this.#go(to)
  }

  #go(page: number): void {
    const to = Math.min(Math.max(1, page), this.pageCount)
    // First end a running turn: only then the open pages are the real ones.
    this.#book.settle()
    if (this.pages.includes(to)) return
    this.#keepFocus()
    if (this.#book.shown) {
      this.#book.go(to)
      return
    }
    this.#page = to
    this.#show()
    this.#changed()
  }

  async search(query: string): Promise<Hit[]> {
    const source = this.#source
    const run = ++this.#searchRun
    this.#query = query.trim()
    this.#hits = []
    this.#hit = -1
    this.#searchFailed = false
    if (!source || this.#query.length < 2) {
      this.#drawSearch(false)
      this.#redraw()
      return []
    }
    this.#drawSearch(true)
    const block = source.manifest.text_block_pages
    const found: Hit[][] = []
    let failed = false
    const blocks = Array.from({ length: Math.ceil(source.pageCount / block) }, (_, index) => index)
    const work = async (): Promise<void> => {
      for (let index = blocks.shift(); index !== undefined && run === this.#searchRun; index = blocks.shift()) {
        const hits: Hit[] = []
        try {
          for (let page = index * block + 1; page <= Math.min((index + 1) * block, source.pageCount); page++) {
            hits.push(...findOnPage(page, await source.words(page), this.#query))
          }
        } catch {
          failed = true
        }
        found[index] = hits
      }
    }
    await Promise.all([work(), work(), work(), work()])
    if (run !== this.#searchRun) return []
    this.#hits = found.flat()
    this.#searchFailed = failed
    this.#drawSearch(false)
    this.#redraw()
    return this.#hits
  }

  // ---- life cycle -------------------------------------------------------------

  connectedCallback(): void {
    // What the host set before the element was defined hides our setters.
    for (const name of ['src', 'mode', 'flip', 'target', 'editable', 'listPosition', 'marks', 'articles', 'actions', 'page'] as const) {
      const own = Object.getOwnPropertyDescriptor(this, name)
      if (!own) continue
      delete (this as Partial<RxFlipbook>)[name]
      Object.assign(this, { [name]: own.value })
    }
    // Moved to another place of the page, it stays where the reader was.
    if (!this.#started) this.#page = this.#linked() ?? this.#page
    this.#started = true
    this.#build()
    this.#resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => this.#resized())
    this.#resize?.observe(this)
    document.addEventListener('keydown', this.#key)
    window.addEventListener('hashchange', this.#hash)
    void this.#load()
  }

  disconnectedCallback(): void {
    this.#run++
    this.#searchRun++
    this.#resize?.disconnect()
    document.removeEventListener('keydown', this.#key)
    window.removeEventListener('hashchange', this.#hash)
    clearTimeout(this.#toast)
    this.#book?.hide()
    this.#desk?.hide()
    this.#source = undefined
    this.#root.replaceChildren()
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before === after) return
    if (!this.isConnected || !this.#ui.root) {
      if (name === 'page' || (name === 'src' && before !== null)) this.#page = this.#startPage()
      return
    }
    if (name === 'page') this.goTo(Number(after))
    else if (name === 'target') this.#redraw()
    else if (name === 'list-position') this.#layout()
    else if (name === 'mode' || name === 'flip') {
      this.#single = undefined
      this.#show(true)
      this.#changed()
    } else {
      if (name === 'src') this.#page = this.#startPage()
      this.#build()
      void this.#load()
    }
  }

  #startPage(): number { return Math.max(1, Math.round(Number(this.getAttribute('page')) || 1)) }

  async #load(): Promise<void> {
    const run = ++this.#run
    this.#reported = ''
    this.#source = undefined
    this.#outline = undefined
    this.#searchRun++
    this.#query = ''
    this.#hits = []
    this.#hit = -1
    this.#searchFailed = false
    const src = this.getAttribute('src')
    if (!src) return
    this.#message(this.#t.loading)
    // Looked up when it is needed: the host may set it after the element is there.
    const source = new DocumentSource(src, () => this.renewSrc?.())
    try {
      await source.load()
    } catch (error) {
      if (run !== this.#run) return
      this.#failed(error instanceof SourceError ? error.reason : 'load')
      return
    }
    if (run !== this.#run) return
    this.#source = source
    this.#page = Math.min(this.#page, source.pageCount)
    this.#saved = this.#readSaved()
    this.#message()
    this.#show(true)
    this.#drawTab()
    this.#changed()
    this.#emit('ready', { pageCount: source.pageCount })
  }

  #failed(reason: Reason): void {
    this.#message(reason === 'forbidden' ? this.#t.errorForbidden : this.#t.errorLoad, true)
    this.#emit('error', { reason })
  }

  // ---- state ----------------------------------------------------------------------

  get #t(): Messages { return messages(this.getAttribute('lang') || this.closest('[lang]')?.getAttribute('lang') || document.documentElement.lang) }

  get #editable(): boolean { return this.hasAttribute('editable') && this.getAttribute('editable') !== 'false' }

  #narrow(): boolean { return this.clientWidth > 0 && this.clientWidth < NARROW }

  /** The reader's choice wins over the host's default. */
  #listPosition(): ListPosition {
    if (this.#listAt) return this.#listAt
    let kept: string | null = null
    try {
      kept = localStorage.getItem(LIST_POSITION_KEY)
    } catch {
      // Private mode: the host's default.
    }
    return kept === 'bottom' || kept === 'right' ? kept : this.getAttribute('list-position') === 'bottom' ? 'bottom' : 'right'
  }

  #setListPosition(position: ListPosition): void {
    this.#listAt = position
    try {
      localStorage.setItem(LIST_POSITION_KEY, position)
    } catch {
      // Private mode: kept as long as the page.
    }
    this.#layout()
  }

  #isSingle(): boolean {
    if (this.#editable || this.#narrow()) return true
    return this.#single ?? this.getAttribute('mode') === 'single'
  }

  /** Motion can be switched off by the host and by the reader's system. */
  #animated(): boolean {
    return this.getAttribute('flip') !== 'off' && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  }

  #show(rebuild = false): void {
    if (!this.#source) return
    this.#book.settle()
    const flat = this.#zoom === 1 && !this.#editable && this.#animated()
    if (flat) {
      this.#desk.hide()
      if (rebuild || !this.#book.shown) this.#book.show(this.#page, this.#isSingle(), true)
    } else {
      this.#book.hide()
      this.#desk.show(this.pages, this.#zoom)
      const hit = this.#hits[this.#hit]
      if (hit?.rects[0] && this.pages.includes(hit.page)) this.#desk.reveal(hit.page, hit.rects[0])
    }
  }

  #setZoom(zoom: number): void {
    this.#zoom = zoom
    this.#keepFocus()
    this.#closePop()
    this.#show()
    this.#drawBar()
  }

  #resized(): void {
    const size = `${this.clientWidth}x${this.clientHeight}`
    if (size === this.#size) return
    // Hidden, for example in a closed tab: laid out when it is shown again.
    if (!this.clientWidth) {
      this.#size = ''
      return
    }
    this.#size = size
    this.#closePop()
    if (this.#wasNarrow !== this.#narrow()) {
      this.#wasNarrow = this.#narrow()
      if (this.#narrow()) this.#side = this.#list = false
      this.#layout()
      this.#show(true)
      this.#changed()
    } else {
      this.#fit()
    }
  }

  #fit(): void {
    if (!this.clientWidth) return
    if (this.#book?.shown) this.#book.resize(this.#isSingle())
    if (this.#desk?.shown) this.#desk.zoom(this.#zoom)
  }

  #changed(): void {
    this.#closePop()
    this.#drawBar()
    this.#drawList()
    this.#markCurrent()
    const pages = this.pages
    if (this.#reported === pages.join()) return
    this.#reported = pages.join()
    this.#emit('page-change', { page: this.#page, pages })
  }

  #redraw(): void {
    if (!this.#ui.root) return
    this.#book.draw()
    this.#desk.draw()
    this.#drawList()
  }

  #emit<K extends keyof FlipbookEvents>(name: K, detail: FlipbookEvents[K]): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }))
  }

  // ---- frame ------------------------------------------------------------------------

  #build(): void {
    const t = this.#t
    this.#book?.hide()
    this.#desk?.hide()

    const button = (name: IconName, label: string, run: () => void, extra = '') =>
      h('button', { 'type': 'button', 'class': `icon ${extra}`, 'aria-label': label, 'title': label, 'onclick': run }, icon(name))
    const ui: Record<string, HTMLElement> = this.#ui = {}

    const query = h('input', { 'type': 'search', 'placeholder': t.searchPlaceholder, 'aria-label': t.search })
    const form = h('form', {
      class: 'query', role: 'search',
      onsubmit: (event: Event) => {
        event.preventDefault()
        // Enter on the same query walks through the results.
        if (this.#query === query.value.trim() && this.#hits.length) return this.#openHit((this.#hit + 1) % this.#hits.length)
        this.#openTab('search')
        void this.search(query.value).then((hits) => { if (hits.length) this.#openHit(0) })
      },
    }, icon('search'), query)
    const page = h('input', {
      'type': 'text', 'inputmode': 'numeric', 'aria-label': t.page,
      'onchange': () => { const to = parseInt(page.value, 10); if (to) this.#go(to); this.#drawBar() },
      'onfocus': () => page.select(),
    })

    ui.query = query
    ui.sideButton = button('panel', t.toggleSide, () => { this.#side = !this.#side; if (this.#narrow()) this.#list = false; this.#layout() })
    ui.page = page
    ui.count = h('span')
    ui.first = button('first', t.first, () => this.#go(1), 'wide')
    ui.prev = button('prev', t.previous, () => this.#step(-1))
    ui.next = button('next', t.next, () => this.#step(1))
    ui.last = button('last', t.last, () => this.#go(this.pageCount), 'wide')
    ui.out = button('minus', t.zoomOut, () => this.#zoomBy(-1), 'medium')
    ui.zoom = h('button', { 'type': 'button', 'class': 'zoom medium', 'title': t.fit, 'onclick': () => this.#setZoom(1) })
    ui.in = button('plus', t.zoomIn, () => this.#zoomBy(1))
    ui.single = button('single', t.single, () => this.#setSingle(true), 'medium wide')
    ui.spread = button('spread', t.spread, () => this.#setSingle(false), 'medium wide')
    ui.save = button('star', t.save, () => this.#toggleSaved(), 'icon--star')
    const bar = h('div', { 'class': 'bar', 'role': 'toolbar', 'aria-label': t.document },
      ui.sideButton, form, h('span', { class: 'bar__gap medium' }),
      h('div', { class: 'pager' }, ui.first, ui.prev, page, ui.count, ui.next, ui.last), h('span', { class: 'bar__gap medium' }),
      ui.out, ui.zoom, ui.in, ui.single, ui.spread, ui.save,
      button('link', t.copyLink, () => void this.#copyLink(), 'medium'),
      button('print', t.print, () => void this.#print(this.pages), 'medium'),
      typeof document.documentElement.requestFullscreen === 'function' && button('full', t.fullscreen, () => void this.#fullscreen(), 'medium'),
    )

    const tabs: [Tab, IconName][] = [['pages', 'grid'], ['contents', 'list'], ['search', 'search'], ['saved', 'star']]
    ui.tabs = h('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(([tab, name]) =>
      h('button', { 'type': 'button', 'role': 'tab', 'data-tab': tab, 'onclick': () => this.#openTab(tab) }, icon(name), t[tab])))
    ui.panel = h('div', { class: 'panel', role: 'tabpanel' })
    ui.side = h('aside', { 'class': 'side', 'aria-label': t.document }, ui.tabs, ui.panel)

    ui.view = h('div', { class: 'view' })
    ui.state = h('div', { class: 'state', role: 'status' })
    ui.reopen = h('button', { type: 'button', class: 'button reopen', onclick: () => { this.#list = true; if (this.#narrow()) this.#side = false; this.#layout() } }, icon('tag'), t.openArticles)
    ui.stage = h('div', { class: 'stage', tabindex: -1 },
      ui.view, ui.state,
      h('button', { 'type': 'button', 'class': 'turn turn--prev', 'aria-label': t.previous, 'onclick': () => this.#step(-1) }, icon('prev')),
      h('button', { 'type': 'button', 'class': 'turn turn--next', 'aria-label': t.next, 'onclick': () => this.#step(1) }, icon('next')),
      ui.reopen)
    this.#stageEvents(ui.stage)

    ui.listTitle = h('h2')
    ui.listCount = h('span', { class: 'count' })
    ui.articles = h('div', { class: 'panel articles' })
    const place = (position: ListPosition, name: IconName, label: string) =>
      h('button', { 'type': 'button', 'class': 'seg', 'data-position': position, 'aria-label': label, 'title': label, 'onclick': () => this.#setListPosition(position) }, icon(name))
    ui.places = h('div', { class: 'segs medium', role: 'group' }, place('right', 'right', t.listRight), place('bottom', 'bottom', t.listBottom))
    ui.savePages = h('button', { type: 'button', class: 'pill', onclick: () => this.#toggleSaved() }, icon('star'), h('span'))
    ui.addAll = h('button', { type: 'button', class: 'button button--small', onclick: () => this.#addAll() }, icon('cart'), t.addAll)
    ui.allActions = h('div', { class: 'list__actions' })
    // Closing the list leaves the side panel as it is.
    ui.list = h('aside', { 'class': 'list', 'aria-label': t.articles },
      h('div', { class: 'list__head' }, h('div', { class: 'list__title' }, ui.listTitle, ui.listCount), ui.places, button('close', t.close, () => { this.#list = false; this.#layout() })),
      h('div', { class: 'list__tools' }, ui.savePages, ui.addAll, ui.allActions),
      ui.articles)
    ui.live = h('div', { 'class': 'visually-hidden', 'aria-live': 'polite' })

    ui.root = h('div', { class: 'root' }, bar, ui.side, ui.stage, ui.list, ui.live)
    this.#drawAllActions()
    const style = h('style')
    style.textContent = css
    this.#root.replaceChildren(style, ui.root)
    // Measured only now: without its style the element has no width.
    this.#wasNarrow = this.#narrow()
    if (this.#wasNarrow) this.#side = this.#list = false

    const context: SheetContext = {
      get source() { return source() },
      marks: page => this.#marks.get(page) ?? [],
      hits: page => this.#hits.flatMap((hit, index) => hit.page === page ? hit.rects.map(rect => ({ rect, active: index === this.#hit })) : []),
      label: mark => `${this.#t.article} ${this.#articles[mark.sku]?.name ?? ''} ${mark.sku}`.replace(/\s+/g, ' '),
      pageLabel: page => `${this.#t.page} ${page}`,
      target: () => this.getAttribute('target'),
    }
    const source = () => this.#source as DocumentSource
    this.#book = new Book(ui.view, context, (page) => {
      if (page === this.#page) return
      this.#page = page
      this.#changed()
    })
    this.#desk = new Desk(ui.view, context, this.#editable ? (page, rect) => this.#emit('mark-create', { page, ...rect }) : undefined)
    this.#layout()
    this.#drawTab()
    this.#drawBar()
  }

  #layout(): void {
    const { side, list, reopen, sideButton, root } = this.#ui
    if (!side || !list || !reopen || !sideButton) return
    const hasMarks = this.#marks.size > 0 && !this.#editable
    const position = this.#listPosition()
    root?.classList.toggle('root--bottom', position === 'bottom')
    for (const button of this.#root.querySelectorAll<HTMLElement>('[data-position]')) button.setAttribute('aria-pressed', String(button.dataset.position === position))
    side.hidden = !this.#side
    list.hidden = !this.#list || !hasMarks
    reopen.hidden = this.#list || !hasMarks
    sideButton.setAttribute('aria-pressed', String(this.#side))
    this.#fit()
    if (this.#side) this.#markCurrent()
  }

  #message(text?: string, retry = false): void {
    const state = this.#ui.state as HTMLElement
    state.hidden = !text
    state.replaceChildren()
    if (text) state.append(h('p', {}, text))
    if (retry) state.append(h('button', { type: 'button', class: 'button', onclick: () => void this.#load() }, this.#t.retry))
  }

  #drawBar(): void {
    const ui = this.#ui
    const pages = this.pages
    const count = this.pageCount
    ;(ui.page as HTMLInputElement).value = pages.join('-')
    ;(ui.count as HTMLElement).textContent = count ? `/ ${count}` : ''
    const start = !count || pages[0] === 1
    const end = !count || pages[pages.length - 1] === count
    for (const name of ['first', 'prev']) (ui[name] as HTMLButtonElement).disabled = start
    for (const name of ['next', 'last']) (ui[name] as HTMLButtonElement).disabled = end
    for (const turn of this.#root.querySelectorAll<HTMLButtonElement>('.turn')) turn.disabled = turn.classList.contains('turn--prev') ? start : end
    ;(ui.zoom as HTMLElement).textContent = `${Math.round(this.#zoom * 100)} %`
    ;(ui.out as HTMLButtonElement).disabled = this.#zoom === ZOOMS[0]
    // A phone has no room for it, but a way back is needed.
    ui.out?.classList.toggle('medium', this.#zoom === ZOOMS[0])
    ;(ui.in as HTMLButtonElement).disabled = this.#zoom === ZOOMS[ZOOMS.length - 1]
    ui.single?.setAttribute('aria-pressed', String(this.#isSingle()))
    ui.spread?.setAttribute('aria-pressed', String(!this.#isSingle()))
    ;(ui.single as HTMLElement).hidden = (ui.spread as HTMLElement).hidden = this.#editable
    const saved = pages.some(page => this.#saved.includes(page))
    ui.save?.setAttribute('aria-pressed', String(saved))
    ui.save?.setAttribute('aria-label', saved ? this.#t.unsave : this.#t.save)
    ;(ui.save as HTMLElement).hidden = this.#editable
    ui.savePages?.setAttribute('aria-pressed', String(saved))
    const pill = ui.savePages?.querySelector('span')
    if (pill) pill.textContent = saved ? this.#t.pagesSaved : this.#t.savePages
    if (count) (ui.live as HTMLElement).textContent = `${this.#t.page} ${pages.join(', ')} ${this.#t.of} ${count}`
  }

  #step(direction: 1 | -1): void {
    this.#book.settle()
    const pages = this.pages
    const to = direction === 1 ? (pages[pages.length - 1] as number) + 1 : (pages[0] as number) - 1
    if (to >= 1 && to <= this.pageCount) this.#go(to)
  }

  #zoomBy(direction: 1 | -1): void {
    const next = ZOOMS[ZOOMS.indexOf(this.#zoom) + direction]
    if (next) this.#setZoom(next)
  }

  #setSingle(single: boolean): void {
    if (single === this.#isSingle()) return
    this.#single = single
    this.#show(true)
    this.#changed()
  }

  // ---- side panel -------------------------------------------------------------------------

  #openTab(tab: Tab): void {
    this.#tab = tab
    this.#side = true
    if (this.#narrow()) this.#list = false
    this.#layout()
    this.#drawTab()
  }

  #drawTab(): void {
    for (const tab of this.#root.querySelectorAll('[role=tab]')) tab.setAttribute('aria-selected', String((tab as HTMLElement).dataset.tab === this.#tab))
    const panel = this.#ui.panel as HTMLElement
    panel.replaceChildren()
    const source = this.#source
    if (!source) return
    if (this.#tab === 'pages') {
      panel.append(this.#thumbs(Array.from({ length: source.pageCount }, (_, index) => index + 1)))
      this.#markCurrent()
    } else if (this.#tab === 'saved') {
      if (!this.#saved.length) {
        panel.append(h('p', { class: 'note' }, this.#t.noSaved))
        return
      }
      panel.append(this.#thumbs(this.#saved), h('p', { class: 'note' },
        h('button', { type: 'button', class: 'button button--quiet', onclick: () => void this.#print(this.#saved) }, icon('print'), this.#t.printSaved)))
    } else if (this.#tab === 'contents') {
      void this.#drawContents(panel, source)
    } else {
      this.#drawSearch(false)
    }
  }

  #thumbs(pages: number[]): HTMLElement {
    const source = this.#source as DocumentSource
    return h('div', { class: 'thumbs' }, ...pages.map((page) => {
      const image = h('img', { alt: '', loading: 'lazy', decoding: 'async' })
      source.show(image, () => source.thumbUrl(page))
      image.style.aspectRatio = `1 / ${source.ratio(page)}`
      return h('button', { 'type': 'button', 'class': 'thumb', 'data-page': page, 'aria-label': `${this.#t.page} ${page}`, 'onclick': () => this.#jump(page) }, image, String(page))
    }))
  }

  async #drawContents(panel: HTMLElement, source: DocumentSource): Promise<void> {
    const outline = this.#outline ??= source.outline()
    const entries = await outline.catch(() => undefined)
    // Not kept, so opening the tab again tries again.
    if (!entries && this.#outline === outline) this.#outline = undefined
    if (this.#tab !== 'contents' || source !== this.#source) return
    if (!entries?.length) {
      panel.replaceChildren(h('p', { class: 'note', role: 'status' }, entries ? this.#t.noContents : this.#t.contentsFailed))
      return
    }
    panel.replaceChildren(...entries.map((entry) => {
      const row = h('button', { 'type': 'button', 'class': 'row', 'data-page': entry.page, 'onclick': () => this.#jump(entry.page) }, h('span', {}, entry.title), h('small', {}, String(entry.page)))
      row.style.paddingLeft = `${6 + entry.level * 14}px`
      return row
    }))
    this.#markCurrent()
  }

  #drawSearch(running: boolean): void {
    const panel = this.#ui.panel
    if (this.#tab !== 'search' || !panel) return
    if (running || this.#query.length < 2 || !this.#hits.length) {
      panel.replaceChildren(h('p', { class: 'note', role: 'status' }, running ? this.#t.searching : this.#query.length < 2 ? this.#t.searchPlaceholder : this.#searchFailed ? this.#t.searchFailed : this.#t.noResults))
      return
    }
    const shown = this.#hits.slice(0, 300)
    panel.replaceChildren(h('p', { class: 'note', role: 'status' }, `${this.#hits.length} ${this.#hits.length === 1 ? this.#t.result : this.#t.results}${this.#searchFailed ? `. ${this.#t.searchFailed}` : ''}`), ...shown.map((hit, index) =>
      h('button', { 'type': 'button', 'class': 'row', 'data-hit': index, 'aria-current': index === this.#hit, 'onclick': () => this.#openHit(index) },
        h('span', {}, hit.before ? `${hit.before} ` : '', h('mark', {}, hit.match), hit.after ? ` ${hit.after}` : ''), h('small', {}, String(hit.page)))))
  }

  #openHit(index: number): void {
    const hit = this.#hits[index]
    if (!hit) return
    this.#hit = index
    this.#go(hit.page)
    this.#book.draw()
    this.#desk.draw()
    if (hit.rects[0]) this.#desk.reveal(hit.page, hit.rects[0])
    for (const row of this.#root.querySelectorAll<HTMLElement>('[data-hit]')) {
      const current = Number(row.dataset.hit) === index
      row.setAttribute('aria-current', String(current))
      if (current) row.scrollIntoView?.({ block: 'nearest' })
    }
  }

  #jump(page: number): void {
    this.#go(page)
    if (this.#narrow()) {
      this.#side = false
      this.#layout()
    }
  }

  #markCurrent(): void {
    const panel = this.#ui.panel
    if (!panel || this.#tab === 'search') return
    const pages = this.pages
    const rows = [...panel.querySelectorAll<HTMLElement>('[data-page]')]
    // In the contents the chapter that was begun last is the current one.
    const chapter = this.#tab === 'contents' ? rows.filter(row => Number(row.dataset.page) <= (pages[pages.length - 1] as number)).pop() : undefined
    for (const row of rows) {
      const current = chapter ? row === chapter : this.#tab !== 'contents' && pages.includes(Number(row.dataset.page))
      row.setAttribute('aria-current', String(current))
      if (current && this.#side) row.scrollIntoView?.({ block: 'nearest' })
    }
  }

  // ---- articles -------------------------------------------------------------------------------

  #drawList(): void {
    const box = this.#ui.articles
    if (!box) return
    const t = this.#t
    const active = this.#root.activeElement
    const focused = box.contains(active) ? active as HTMLElement : null
    const focusedSku = focused?.closest<HTMLElement>('.article')?.dataset.sku
    const focusedPart = focused?.dataset.action !== undefined ? `[data-action=${JSON.stringify(focused.dataset.action)}]` : focused?.matches('.quantity') ? '.quantity' : focused?.matches('.button') ? '.article__buy .button' : '.article__text'
    const typed = new Map([...box.querySelectorAll<HTMLInputElement>('.article .quantity')]
      .filter(input => input.value !== input.defaultValue).map(input => [input.closest<HTMLElement>('.article')?.dataset.sku ?? '', input.value]))
    const pages = this.pages
    ;(this.#ui.listTitle as HTMLElement).textContent = pages.length > 1 ? t.articlesMany : t.articles

    // Every article once, under the first open page that shows it.
    const byPage = new Map<number, string[]>()
    const seen = new Set<string>()
    for (const page of pages) {
      for (const mark of this.#marks.get(page) ?? []) {
        if (seen.has(mark.sku)) continue
        seen.add(mark.sku)
        const list = byPage.get(page)
        if (list) list.push(mark.sku)
        else byPage.set(page, [mark.sku])
      }
    }
    ;(this.#ui.listCount as HTMLElement).textContent = seen.size ? String(seen.size) : ''

    const sections = [...byPage].map(([page, skus]) => {
      const families = new Map<string, string[]>()
      for (const sku of skus) {
        const family = this.#articles[sku]?.family ?? ''
        const list = families.get(family)
        if (list) list.push(sku)
        else families.set(family, [sku])
      }
      // Articles without a family come last, under a heading only if there are others.
      const order = [...families.keys()].sort((a, b) => Number(a === '') - Number(b === ''))
      return h('section', { 'class': 'page-group', 'data-group': page },
        h('div', { class: 'page-group__head' }, h('span', {}, `${t.page} ${page}`), h('small', {}, `${skus.length} ${t.count}`)),
        ...order.map((family) => {
          const rows = (families.get(family) as string[]).map(sku => this.#row(sku, page, typed.get(sku)))
          const list = h('div', { class: 'rows' }, ...rows)
          if (!family && order.length === 1) return h('div', { class: 'family-group' }, list)
          return h('details', { class: 'family-group', open: true },
            h('summary', {}, h('h3', { class: 'family' }, family || t.other), h('span', { class: 'count' }, String(rows.length)), icon('next')),
            list)
        }))
    })
    box.replaceChildren(...sections)
    if (!seen.size) box.append(h('p', { class: 'note' }, t.noArticles))
    ;(this.#ui.addAll as HTMLElement).hidden = ![...seen].some(sku => this.#articles[sku]?.orderable)
    for (const button of this.#ui.allActions?.querySelectorAll<HTMLElement>('button') ?? []) {
      const action = this.#actions.find(candidate => candidate.id === button.dataset.action)
      button.hidden = !action || ![...seen].some(sku => this.#offered(action, sku))
    }
    if (focused && focusedSku !== undefined) {
      const row = [...box.querySelectorAll<HTMLElement>('.article')].find(candidate => candidate.dataset.sku === focusedSku)
      row?.querySelector<HTMLElement>(focusedPart)?.focus({ preventScroll: true })
    }
    this.#layout()
  }

  #row(sku: string, page: number, typed?: string): HTMLElement {
    const t = this.#t
    const article = this.#articles[sku] ?? {}
    const step = article.step ?? 1
    const quantity = h('input', { 'class': 'quantity', 'type': 'number', 'min': step, 'step': step, 'value': step, 'aria-label': `${t.quantity}: ${article.name ?? sku}` })
    if (typed) quantity.value = typed
    const amount = () => this.#amount(quantity, step)
    const actions = this.#actions.filter(action => action.inList && this.#offered(action, sku)).map(action =>
      h('button', {
        'type': 'button', 'class': 'icon article__action', 'data-action': action.id, 'title': action.label, 'aria-label': `${action.label}: ${article.name ?? sku}`,
        'onclick': () => this.#emit('article-action', { id: action.id, sku, quantity: amount(), page }),
      }, icon(action.icon ?? 'link')))
    const row = h('div', { 'class': 'article', 'data-sku': sku },
      this.#image(article),
      h('button', { type: 'button', class: 'article__text', onclick: () => this.#openArticle(sku, page) },
        h('small', {}, sku), h('strong', {}, article.name ?? `${t.article} ${sku}`)),
      article.price ? h('span', { class: 'article__price' }, article.price) : h('span'),
      (article.orderable || actions.length > 0) && h('div', { class: 'article__buy' }, ...actions,
        article.orderable && quantity,
        article.orderable && h('button', {
          'type': 'button', 'class': 'button button--small', 'aria-label': `${t.add}: ${article.name ?? sku}`,
          'onclick': () => this.#emit('add-to-cart', { sku, quantity: amount(), page }),
        }, t.addShort)))
    row.addEventListener('mouseenter', () => this.#hot(sku, true))
    row.addEventListener('mouseleave', () => this.#hot(sku, false))
    return row
  }

  /** What a quantity field says, as a whole number of steps and at least one step. */
  #amount(input: HTMLInputElement, step: number): number {
    const asked = Number(input.value)
    return Number.isFinite(asked) && asked > 0 ? Math.max(step, Math.ceil(asked / step) * step) : step
  }

  #offered(action: ArticleAction, sku: string): boolean { return action.offered?.(sku) ?? true }

  /** The host's choices for all articles of the open pages, next to "add all". */
  #drawAllActions(): void {
    this.#ui.allActions?.replaceChildren(...this.#actions.filter(action => action.allLabel).map(action =>
      h('button', {
        'type': 'button', 'class': 'pill', 'data-action': action.id,
        'onclick': () => {
          const items = this.#lines(sku => this.#offered(action, sku))
          if (items.length) this.#emit('article-action-many', { id: action.id, items })
        },
      }, icon(action.icon ?? 'link'), action.allLabel)))
  }

  #addAll(): void {
    const items = this.#lines(sku => Boolean(this.#articles[sku]?.orderable))
    if (items.length) this.#emit('add-many-to-cart', { items })
  }

  /** The rows of the list that are wanted, each with the quantity entered there. */
  #lines(wanted: (sku: string) => boolean): CartLine[] {
    const items: CartLine[] = []
    for (const row of this.#ui.articles?.querySelectorAll<HTMLElement>('.article') ?? []) {
      const sku = row.dataset.sku as string
      if (!wanted(sku)) continue
      const step = this.#articles[sku]?.step ?? 1
      const page = Number(row.closest<HTMLElement>('[data-group]')?.dataset.group)
      const input = row.querySelector<HTMLInputElement>('.quantity')
      items.push({ sku, quantity: input ? this.#amount(input, step) : step, page })
    }
    return items
  }

  /** Lists every page that carries the number, and lights it up there. */
  #searchCatalogue(sku: string): void {
    this.#closePop()
    const query = this.#ui.query as HTMLInputElement | undefined
    if (query) query.value = sku
    this.#openTab('search')
    void this.search(sku)
  }

  #image(article: Article): HTMLElement {
    const none = () => h('span', { class: 'article__image article__image--none' }, icon('tag'))
    if (!article.image) return none()
    const image = h('img', { class: 'article__image', src: article.image, alt: '', loading: 'lazy' })
    image.addEventListener('error', () => image.replaceWith(none()))
    return image
  }

  /** A mark and its row in the list light up together. */
  #hot(sku: string, on: boolean): void {
    for (const element of this.#root.querySelectorAll<HTMLElement>('[data-sku]')) {
      if (element.dataset.sku === sku) element.classList.toggle(element.classList.contains('mark') ? 'mark--hot' : 'article--hot', on)
    }
  }

  #openArticle(sku: string, page: number): void {
    const url = webAddress(this.#articles[sku]?.url)
    const event = new CustomEvent('article-open', { detail: { sku, page, url }, bubbles: true, composed: true, cancelable: true })
    // The host may route by itself; otherwise the address is opened.
    if (this.dispatchEvent(event) && url) window.location.assign(url)
  }

  #openPop(mark: Mark, anchor: Element): void {
    this.#closePop()
    const t = this.#t
    const article = this.#articles[mark.sku] ?? {}
    const step = article.step ?? 1
    const quantity = h('input', { 'class': 'quantity', 'type': 'number', 'min': step, 'step': step, 'value': step, 'aria-label': t.quantity })
    const item = (name: IconName, label: string, hint: string | undefined, run: () => void, extra = '') =>
      h('button', { type: 'button', class: `pop__item ${extra}`, onclick: run }, icon(name), h('span', {}, h('strong', {}, label), hint && h('small', {}, hint)))
    const pop = h('div', { 'class': 'pop', 'role': 'dialog', 'aria-label': article.name ?? mark.sku },
      h('div', { class: 'pop__head' }, this.#image(article),
        h('div', { class: 'article__text' }, h('small', {}, `${t.number} ${mark.sku} · ${t.page} ${mark.page}`), h('strong', {}, article.name ?? `${t.article} ${mark.sku}`)),
        h('button', { 'type': 'button', 'class': 'icon', 'aria-label': t.close, 'onclick': () => this.#closePop(true) }, icon('close'))),
      article.price && h('p', { class: 'pop__price' }, article.price),
      article.availability && h('p', { class: article.available ? 'available' : '' }, article.availability),
      h('div', { class: 'pop__menu' },
        item('open', t.open, t.openHint, () => this.#openArticle(mark.sku, mark.page), 'pop__item--main'),
        article.orderable && h('div', { class: 'pop__item pop__item--cart' }, icon('cart'), h('span', {}, h('strong', {}, t.add)), quantity,
          h('button', {
            type: 'button', class: 'button',
            onclick: () => {
              this.#emit('add-to-cart', { sku: mark.sku, quantity: this.#amount(quantity, step), page: mark.page })
              this.#closePop(true)
            },
          }, t.addShort)),
        ...this.#actions.filter(action => this.#offered(action, mark.sku)).map(action => item(action.icon ?? 'link', action.label, action.hint, () => {
          this.#emit('article-action', { id: action.id, sku: mark.sku, quantity: this.#amount(quantity, step), page: mark.page })
          this.#closePop(true)
        })),
        item('book', t.searchCatalogue, t.searchCatalogueHint, () => this.#searchCatalogue(mark.sku))))
    const stage = this.#ui.stage as HTMLElement
    stage.append(pop)
    const area = stage.getBoundingClientRect()
    const at = anchor.getBoundingClientRect()
    const left = Math.min(Math.max(8, at.left - area.left + at.width / 2 - pop.offsetWidth / 2), Math.max(8, area.width - pop.offsetWidth - 8))
    const below = at.bottom - area.top + 8
    const top = below + pop.offsetHeight < area.height ? below : Math.max(8, at.top - area.top - pop.offsetHeight - 8)
    pop.style.left = `${left}px`
    pop.style.top = `${top}px`
    this.#ui.pop = pop
    this.#popMark = mark
    pop.querySelector<HTMLElement>('.pop__item--main')?.focus({ preventScroll: true })
  }

  /** Its article became known while it was open. */
  #refreshPop(mark: Mark): void {
    const typed = this.#ui.pop?.querySelector<HTMLInputElement>('.quantity')
    const anchor = (this.#book.shown ? this.#book : this.#desk).spot(mark)
    if (!anchor) return
    this.#openPop(mark, anchor)
    const quantity = this.#ui.pop?.querySelector<HTMLInputElement>('.quantity')
    if (typed && quantity && typed.value !== typed.defaultValue) quantity.value = typed.value
  }

  /** The mark or the box that has the focus is about to go: keys must still arrive. */
  #keepFocus(): void {
    if (this.#root.activeElement?.closest('.view, .pop')) this.#ui.stage?.focus({ preventScroll: true })
  }

  #closePop(focus = false): void {
    this.#ui.pop?.remove()
    if (focus && this.#popMark) (this.#book.shown ? this.#book : this.#desk).spot(this.#popMark)?.focus({ preventScroll: true })
    delete this.#ui.pop
    this.#popMark = undefined
  }

  // ---- input --------------------------------------------------------------------------------------

  #activate(mark: Mark, anchor: Element): void {
    if (this.#editable) this.#emit('mark-select', { mark })
    else this.#openPop(mark, anchor)
  }

  #stageEvents(stage: HTMLElement): void {
    // A tap, told apart from a swipe that starts on a mark and turns the page.
    let down: { x: number, y: number, mark: Mark | undefined } | undefined
    stage.addEventListener('pointerdown', (event) => {
      down = { x: event.clientX, y: event.clientY, mark: markOf(event.target) }
      if (!(event.target as Element).closest('.pop')) this.#closePop()
    })
    stage.addEventListener('pointerup', (event) => {
      const start = down
      down = undefined
      const across = start ? event.clientX - start.x : 0
      // The book turns by itself; without the curl a swipe is ours.
      if (start && event.pointerType === 'touch' && this.#zoom === 1 && !this.#book.shown && !this.#editable
        && Math.abs(across) >= 30 && Math.abs(across) > Math.abs(event.clientY - start.y)) return this.#step(across < 0 ? 1 : -1)
      if (!start?.mark || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return
      const anchor = (event.target as Element).closest('.mark')
      if (anchor && markOf(anchor) === start.mark) this.#activate(start.mark, anchor)
    })
    stage.addEventListener('mouseover', (event) => { const mark = markOf(event.target); if (mark) this.#hot(mark.sku, true) })
    stage.addEventListener('mouseout', (event) => { const mark = markOf(event.target); if (mark) this.#hot(mark.sku, false) })
    stage.addEventListener('dblclick', (event) => {
      if (this.#editable || (event.target as Element).closest('button, .pop, .mark, .text span')) return
      this.#setZoom(this.#zoom === 1 ? 2 : 1)
    })
    stage.addEventListener('wheel', (event) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      this.#wheel += event.deltaY
      if (Math.abs(this.#wheel) < 40) return
      this.#zoomBy(this.#wheel < 0 ? 1 : -1)
      this.#wheel = 0
    }, { passive: false })
    // Two fingers: one step per spread or pinch of a quarter.
    const touches = new Map<number, PointerEvent>()
    let distance = 0
    const spread = () => {
      const [a, b] = [...touches.values()] as [PointerEvent, PointerEvent]
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    }
    stage.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') return
      touches.set(event.pointerId, event)
      if (touches.size < 2) return
      down = undefined
      if (touches.size === 2) distance = spread()
    })
    stage.addEventListener('pointermove', (event) => {
      if (!touches.has(event.pointerId)) return
      touches.set(event.pointerId, event)
      if (touches.size !== 2 || !distance) return
      const change = spread() / distance
      if (change > 0.75 && change < 1.33) return
      this.#zoomBy(change > 1 ? 1 : -1)
      distance = spread()
    })
    for (const name of ['pointerup', 'pointercancel', 'pointerleave'] as const) stage.addEventListener(name, event => void touches.delete(event.pointerId))
  }

  #wheel = 0

  /**
   * Keys belong to the viewer when it has the focus. Without any focus on the
   * page it takes the left and right arrow only, and only under the pointer.
   */
  #key = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !this.#source) return
    const inside = event.composedPath().includes(this)
    if (!inside) {
      if (document.activeElement && document.activeElement !== document.body) return
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || !this.matches(':hover')) return
    }
    const target = event.composedPath()[0]
    const typing = target instanceof HTMLElement && target.matches('input, textarea, select')
    if (event.key === 'Escape' && this.#ui.pop) {
      this.#closePop(true)
      event.preventDefault()
      return
    }
    if (typing) return
    const mark = markOf(target ?? null)
    if (mark && (event.key === 'Enter' || event.key === ' ')) {
      this.#activate(mark, target as Element)
      event.preventDefault()
      return
    }
    const actions: Record<string, () => void> = {
      'ArrowRight': () => this.#step(1), 'PageDown': () => this.#step(1),
      'ArrowLeft': () => this.#step(-1), 'PageUp': () => this.#step(-1),
      'Home': () => this.#go(1), 'End': () => this.#go(this.pageCount),
      '+': () => this.#zoomBy(1), '-': () => this.#zoomBy(-1), '0': () => this.#setZoom(1),
    }
    const action = actions[event.key]
    // Enlarged, the arrows scroll.
    if (!action || (this.#zoom > 1 && event.key.startsWith('Arrow') && inside)) return
    action()
    event.preventDefault()
  }

  // ---- saved pages, link, print --------------------------------------------------------------------------

  get #savedKey(): string {
    const src = this.getAttribute('src') ?? ''
    return `rx-flipbook:${this.getAttribute('storage-key') || src.split('?')[0]}`
  }

  #readSaved(): number[] {
    try {
      const pages: unknown = JSON.parse(localStorage.getItem(this.#savedKey) ?? '[]')
      return Array.isArray(pages) ? pages.filter((page): page is number => Number.isInteger(page) && page >= 1 && page <= this.pageCount) : []
    } catch {
      return []
    }
  }

  #toggleSaved(): void {
    const pages = this.pages
    const saved = pages.some(page => this.#saved.includes(page))
    this.#saved = saved ? this.#saved.filter(page => !pages.includes(page)) : [...this.#saved, ...pages].sort((a, b) => a - b)
    try {
      localStorage.setItem(this.#savedKey, JSON.stringify(this.#saved))
    } catch {
      // Private mode: the list lives as long as the page.
    }
    this.#drawBar()
    if (this.#tab === 'saved') this.#drawTab()
  }

  /** The page of a link made by `#copyLink`. */
  #linked(): number | undefined {
    const page = Number(/^#p=(\d+)$/.exec(location.hash)?.[1])
    return page >= 1 ? page : undefined
  }

  #hash = (): void => {
    const page = this.#linked()
    if (page) this.goTo(page)
  }

  async #copyLink(): Promise<void> {
    const url = new URL(location.href)
    url.hash = `p=${this.#page}`
    await navigator.clipboard?.writeText(this.linkFor?.(this.#page) ?? url.href).then(() => this.#say(this.#t.copied), () => undefined)
  }

  #say(text: string): void {
    clearTimeout(this.#toast)
    this.#root.querySelector('.toast')?.remove()
    const toast = h('div', { class: 'toast', role: 'status' }, text)
    this.#ui.root?.append(toast)
    this.#toast = setTimeout(() => toast.remove(), 2500)
  }

  async #fullscreen(): Promise<void> {
    await (document.fullscreenElement ? document.exitFullscreen() : this.requestFullscreen()).catch(() => undefined)
  }

  /** Prints page images from a hidden frame, so the host page stays as it is. */
  async #print(pages: number[]): Promise<void> {
    const source = this.#source
    if (!source || !pages.length) return
    const frame = h('iframe', { 'aria-hidden': 'true', 'tabindex': -1 })
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0'
    document.body.append(frame)
    const inner = frame.contentDocument as Document
    const style = inner.createElement('style')
    style.textContent = '@page{margin:8mm}body{margin:0}img{display:block;max-width:100%;max-height:calc(100vh - 2px);margin:auto;break-after:page}img:last-child{break-after:auto}'
    inner.head.append(style)
    await Promise.all(pages.map(page => new Promise<void>((resolve) => {
      const image = inner.createElement('img')
      image.addEventListener('load', () => resolve())
      source.show(image, () => source.pageUrl(page), resolve)
      inner.body.append(image)
    })))
    const view = frame.contentWindow as Window
    view.addEventListener('afterprint', () => setTimeout(() => frame.remove()))
    view.focus()
    view.print()
  }
}

/** Only addresses of web pages. Article data may come from outside, and `javascript:` would run in the shop. */
function webAddress(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    return ['http:', 'https:'].includes(new URL(url, document.baseURI).protocol) ? url : undefined
  } catch {
    return undefined
  }
}

/** Register the custom element (idempotent; a no-op outside a DOM environment). */
export function register(tagName: string = TAG_NAME): void {
  if (typeof customElements === 'undefined') return
  if (!customElements.get(tagName)) customElements.define(tagName, RxFlipbook)
}

register()

declare global {
  interface HTMLElementTagNameMap { [TAG_NAME]: RxFlipbook }
}
