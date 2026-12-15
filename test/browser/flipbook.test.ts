import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { RxFlipbook } from '../../src/index'
import { FakeStorage } from './server'

declare global {
  interface Window { v: RxFlipbook, log: [string, unknown][], ran?: number }
}

const storage = new FakeStorage()
const PHONE: BrowserContextOptions = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const TURN = 1100
let browser: Browser
let errors: string[] = []

beforeAll(async () => {
  await storage.start()
  browser = await chromium.launch({ channel: 'chrome' })
})
afterAll(async () => {
  await browser?.close()
  storage.stop()
})
beforeEach(() => {
  errors = []
  Object.assign(storage, { signature: null, brokenPage: 0, brokenThumb: 0, brokenText: false, requests: [] })
})
afterEach(async () => {
  for (const context of browser.contexts()) await context.close()
  expect(errors).toEqual([])
})

/** `prepare` is the body of a function that gets the element before it is connected. */
async function open(attributes: Record<string, string> = {}, options: BrowserContextOptions = {}, prepare = '', hash = ''): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1300, height: 800 }, ...options })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(storage.base + hash)
  await page.addScriptTag({ url: '/viewer.js', type: 'module' })
  await page.evaluate(async ({ attributes, prepare }) => {
    await customElements.whenDefined('rx-flipbook')
    const v = window.v = document.createElement('rx-flipbook')
    window.log = []
    for (const [name, value] of Object.entries({ src: '/45.pdf', ...attributes })) v.setAttribute(name, value)
    for (const name of ['page-change', 'article-open', 'mark-create', 'ready']) v.addEventListener(name, event => window.log.push([name, (event as CustomEvent).detail]))
    new Function('v', prepare)(v)
    const ready = new Promise((resolve) => { for (const name of ['ready', 'error']) v.addEventListener(name, resolve) })
    document.querySelector('#box')?.append(v)
    await ready
  }, { attributes, prepare })
  await page.waitForTimeout(300)
  return page
}

const pages = (page: Page) => page.evaluate(() => window.v.pages)
/** What the reader really sees, not what the element reports. */
const visible = (page: Page) => page.evaluate(() => {
  const view = window.v.shadowRoot?.querySelector('.view') as HTMLElement
  const area = view.getBoundingClientRect()
  return [...view.querySelectorAll<HTMLElement>('.sheet')].filter((sheet) => {
    const box = sheet.getBoundingClientRect()
    return box.width > 0 && box.left >= area.left - 2 && box.right <= area.right + 2 && getComputedStyle(sheet).display !== 'none'
  }).map(sheet => Number(sheet.dataset.page)).sort((a, b) => a - b)
})
async function settled(page: Page, expected: number[]): Promise<void> {
  await page.waitForTimeout(TURN)
  expect(await pages(page)).toEqual(expected)
  expect(await visible(page)).toEqual(expected)
}
const log = (page: Page, name: string) => page.evaluate(name => window.log.filter(entry => entry[0] === name).map(entry => entry[1]), name)
const changes = async (page: Page) => (await log(page, 'page-change') as { pages: number[] }[]).map(detail => detail.pages)
const go = (page: Page, to: number) => page.evaluate(to => window.v.goTo(to), to)
const next = (page: Page) => page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLElement>('[aria-label="Next page"]')?.click())
const prev = (page: Page) => page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLElement>('[aria-label="Previous page"]')?.click())
const zoomIn = (page: Page) => page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLElement>('[aria-label="Zoom in"]')?.click())
const zoomOut = (page: Page) => page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLElement>('[aria-label="Zoom out"]')?.click())

/** One finger from here to there. */
async function drag(page: Page, from: [number, number], to: [number, number], ms = 150): Promise<void> {
  const touch = await page.context().newCDPSession(page)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] })
  for (let step = 1; step <= 8; step++) {
    await page.waitForTimeout(ms / 8)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * step / 8, y: from[1] + (to[1] - from[1]) * step / 8 }] })
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

describe('turning pages', () => {
  it('goes to every page of a double page book', async () => {
    const page = await open()
    for (const [to, expected] of [[2, [2, 3]], [4, [4, 5]], [3, [2, 3]], [1, [1]], [44, [44, 45]], [43, [42, 43]], [1, [1]]] as const) {
      await go(page, to)
      await settled(page, [...expected])
    }
  })

  it('goes on and back with single pages', async () => {
    const page = await open({ mode: 'single', page: '10' })
    await prev(page)
    await settled(page, [9])
    await next(page)
    await settled(page, [10])
    await go(page, 12)
    await settled(page, [12])
    await go(page, 10)
    await settled(page, [10])
  })

  it.each([100, 400, 900])('swipes both ways on a phone, in %d ms', async (ms) => {
    const page = await open({ page: '10' }, PHONE)
    await drag(page, [320, 300], [80, 320], ms)
    await settled(page, [11])
    await drag(page, [80, 300], [320, 320], ms)
    await settled(page, [10])
  })

  it('is not moved by a click on the paper', async () => {
    const page = await open({ page: '10' })
    const book = await page.locator('rx-flipbook .book').boundingBox()
    if (!book) throw new Error('no book')
    await page.mouse.click(book.x + book.width - 12, book.y + book.height - 12)
    await settled(page, [10, 11])
  })

  it.each([['left', [12, 13]], ['right', [10, 11]]] as const)('is dragged with the %s mouse button: %j', async (button, expected) => {
    const page = await open({ page: '10' })
    const book = await page.locator('rx-flipbook .book').boundingBox()
    if (!book) throw new Error('no book')
    await page.mouse.move(book.x + book.width - 12, book.y + book.height - 12)
    await page.mouse.down({ button })
    await page.mouse.move(book.x + 60, book.y + book.height - 40, { steps: 12 })
    await page.mouse.up({ button })
    await settled(page, [...expected])
  })
})

describe('acting while a page turns', () => {
  it.each([
    ['the end', (page: Page) => go(page, 45), [44, 45]],
    ['another page', (page: Page) => go(page, 30), [30, 31]],
    ['the next page', next, [14, 15]],
    ['the page it turns to', (page: Page) => go(page, 12), [12, 13]],
    ['back', prev, [10, 11]],
    ['the larger view', zoomIn, [12, 13]],
  ] as const)('goes to %s', async (_name, act, expected) => {
    const page = await open({ page: '10' })
    await next(page)
    await page.waitForTimeout(200)
    await act(page)
    await settled(page, [...expected])
  })

  it('keeps working afterwards', async () => {
    const page = await open({ page: '10' })
    await next(page)
    await page.waitForTimeout(200)
    await go(page, 45)
    await settled(page, [44, 45])
    await prev(page)
    await settled(page, [42, 43])
  })

  it('lets a handler of page-change go on', async () => {
    const page = await open({ page: '10' })
    await page.evaluate(() => window.v.addEventListener('page-change', () => window.v.goTo(14), { once: true }))
    await next(page)
    await page.waitForTimeout(TURN)
    await settled(page, [14, 15])
  })
})

it('stops its animation loop with the book', async () => {
  const page = await open({ src: '/600.pdf' })
  const frames = () => page.evaluate(() => new Promise<number>((resolve) => {
    const original = window.requestAnimationFrame
    let count = 0
    window.requestAnimationFrame = (callback) => { count++; return original.call(window, callback) }
    setTimeout(() => { window.requestAnimationFrame = original; resolve(count) }, 500)
  }))
  const one = await frames()
  for (let i = 0; i < 8; i++) {
    await zoomIn(page)
    await zoomOut(page)
  }
  await page.waitForTimeout(200)
  expect(await frames()).toBeLessThan(one * 1.6)
  await page.evaluate(() => window.v.remove())
  await page.waitForTimeout(200)
  expect(await frames()).toBeLessThan(3)
})

describe('a signed address', () => {
  const broken = (page: Page) => page.evaluate(() => [...window.v.shadowRoot?.querySelectorAll('img') ?? []]
    .filter(image => image.src === '' || (image.complete && image.naturalWidth === 0)).length)

  it('is renewed for every image, again and again, also when the host sets renewSrc late', async () => {
    storage.signature = 'a'
    const page = await open({ src: '/45.pdf?signature=a', page: '10' })
    await page.evaluate(() => {
      window.ran = 0
      window.v.renewSrc = async () => `/45.pdf?signature=${['b', 'c'][(window.ran = (window.ran ?? 0) + 1) - 1]}`
      window.v.shadowRoot?.querySelector<HTMLElement>('[aria-label="Show or hide the side panel"]')?.click()
    })
    for (const [signature, to] of [['b', 30], ['c', 10]] as const) {
      // Later than the pause between two renewals.
      await page.evaluate(() => { const now = Date.now(); Date.now = () => now + 60_000 })
      storage.signature = signature
      await go(page, to)
      await page.waitForTimeout(TURN)
      expect(await broken(page)).toBe(0)
    }
    expect(await page.evaluate(() => window.ran)).toBe(2)
  })
})

describe('files that stay broken', () => {
  it('do not make it ask the host again and again', async () => {
    storage.signature = 'a'
    const page = await open({ src: '/600.pdf?signature=a', page: '10' })
    await page.evaluate(() => {
      window.ran = 0
      window.v.renewSrc = async () => { window.ran = (window.ran ?? 0) + 1; return '/600.pdf?signature=dead' }
    })
    storage.signature = 'other'
    await go(page, 300)
    await page.waitForTimeout(TURN)
    await page.evaluate(() => window.v.search('Nr33'))
    expect(await page.evaluate(() => window.ran)).toBe(1)
  })

  it('are asked for once in a search', async () => {
    storage.brokenText = true
    const page = await open({ src: '/600.pdf' })
    await page.evaluate(() => window.v.search('Nr33'))
    expect(storage.requests.filter(request => request.startsWith('text'))).toHaveLength(30)
  })

  it('leave the sharp page alone when the thumbnail is slow to fail', async () => {
    storage.brokenThumb = 11
    const page = await open({ page: '4' }, {}, 'v.renewSrc = () => new Promise(resolve => setTimeout(resolve, 600, "/45.pdf"))')
    await go(page, 10)
    await page.waitForTimeout(TURN + 600)
    expect(await page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLImageElement>('.sheet[data-page="11"] img')?.src)).toContain('d=page')
  })

  it('are tried again on the next visit', async () => {
    storage.brokenPage = 11
    const page = await open({ page: '10' })
    storage.brokenPage = 0
    await next(page)
    await page.waitForTimeout(TURN)
    expect(await page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLImageElement>('.sheet[data-page="11"] img')?.src)).toContain('d=page')
  })
})

describe('page-change', () => {
  it('is sent once for every change and never for another page', async () => {
    const page = await open({ page: '11' })
    expect(await changes(page)).toEqual([[10, 11]])
    expect(await page.evaluate(() => window.log.at(-1)?.[0])).toBe('ready')
    await zoomIn(page)
    await zoomOut(page)
    await page.waitForTimeout(300)
    expect(await changes(page)).toEqual([[10, 11]])
    await next(page)
    await page.waitForTimeout(200)
    await next(page)
    await settled(page, [14, 15])
    expect(await changes(page)).toEqual([[10, 11], [12, 13], [14, 15]])
    await page.setViewportSize({ width: 600, height: 800 })
    await settled(page, [14])
    expect((await changes(page)).slice(3)).toEqual([[14]])
  })

  it.each([
    ['its address', 'v.addEventListener("page-change", e => { location.hash = "p=" + e.detail.page })'],
    ['the attribute', 'v.addEventListener("page-change", e => v.setAttribute("page", e.detail.page))'],
    ['the attribute, a moment later', 'v.addEventListener("page-change", e => setTimeout(() => v.setAttribute("page", e.detail.page)))'],
    ['the property, in a microtask', 'v.addEventListener("page-change", e => queueMicrotask(() => { v.page = e.detail.page }))'],
  ])('may be mirrored by the host into %s', async (_name, host) => {
    const page = await open({ page: '10' }, {}, host)
    await next(page)
    await page.waitForTimeout(200)
    await next(page)
    await page.waitForTimeout(150)
    await next(page)
    await settled(page, [16, 17])
    expect(await changes(page)).toEqual([[10, 11], [12, 13], [14, 15], [16, 17]])
  })
})

it('keeps the thumbnail of a page that cannot be loaded', async () => {
  storage.brokenPage = 11
  const page = await open({ page: '10' })
  const source = await page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLImageElement>('.sheet[data-page="11"] img')?.src)
  expect(source).toContain('d=thumb')
})

describe('the page around it', () => {
  it.each(['on', 'off'])('scrolls on a phone, flip %s', async (flip) => {
    const page = await open({ page: '10', flip }, PHONE)
    await drag(page, [195, 400], [195, 150])
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
    expect(await pages(page)).toEqual([10])
  })

  it('keeps its keys', async () => {
    const page = await open({ page: '10' })
    await page.mouse.move(650, 750)
    await page.keyboard.press('ArrowRight')
    await settled(page, [10, 11])
    await page.mouse.move(650, 300)
    await page.keyboard.press('PageDown')
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
    expect(await pages(page)).toEqual([10, 11])
    await page.evaluate(() => scrollTo(0, 0))
    await page.mouse.move(650, 301)
    await page.keyboard.press('ArrowRight')
    await settled(page, [12, 13])
  })

  it('may show it later', async () => {
    const page = await open({ page: '10' }, PHONE, 'document.querySelector("#box").style.display = "none"')
    await page.evaluate(() => { (document.querySelector('#box') as HTMLElement).style.display = '' })
    await settled(page, [10])
  })

  it('may hide it and set articles meanwhile', async () => {
    const page = await open({ page: '10' })
    const width = () => page.evaluate(() => window.v.shadowRoot?.querySelector('.book')?.clientWidth)
    const before = await width()
    const show = (display: string) => page.evaluate((display) => { (document.querySelector('#box') as HTMLElement).style.display = display }, display)
    await show('none')
    await page.waitForTimeout(100)
    await page.evaluate(() => { window.v.articles = { 1: { name: 'A' } } })
    await show('')
    await settled(page, [10, 11])
    expect(await width()).toBe(before)
  })

  it('may move it without losing the page', async () => {
    const page = await open({ page: '10' })
    await go(page, 30)
    await page.waitForTimeout(TURN)
    await page.evaluate(() => document.body.prepend(document.querySelector('#box') as HTMLElement))
    await settled(page, [30, 31])
  })

  it('can link to a page', async () => {
    const page = await open({ page: '10' }, {}, '', '/#p=20')
    await settled(page, [20, 21])
    await page.evaluate(() => { location.hash = '#p=30' })
    await settled(page, [30, 31])
  })
})

describe('without the curl', () => {
  it('swipes on a phone', async () => {
    const page = await open({ page: '10', flip: 'off' }, PHONE)
    await drag(page, [320, 300], [80, 320], 400)
    await settled(page, [11])
    await drag(page, [80, 300], [320, 320])
    await settled(page, [10])
  })
})

describe('drawing marks', () => {
  const fingers = async (page: Page) => {
    const touch = await page.context().newCDPSession(page)
    return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  }
  const tablet: BrowserContextOptions = { viewport: { width: 1024, height: 768 }, hasTouch: true }

  it('takes one finger and not a pinch', async () => {
    const page = await open({ page: '10', editable: '' }, tablet)
    const touch = await fingers(page)
    await touch('touchStart', [450, 200])
    await touch('touchMove', [550, 260])
    await touch('touchEnd')
    expect(await log(page, 'mark-create')).toHaveLength(1)
    await touch('touchStart', [450, 200])
    await touch('touchStart', [450, 200], [550, 300])
    await touch('touchMove', [400, 150], [600, 350])
    await touch('touchEnd')
    expect(await log(page, 'mark-create')).toHaveLength(1)
  })

  it('ends when another page opens', async () => {
    const page = await open({ page: '10', editable: '' })
    await page.mouse.move(600, 250)
    await page.mouse.down()
    await page.mouse.move(700, 320)
    await go(page, 20)
    await page.mouse.up()
    expect(await log(page, 'mark-create')).toEqual([])
  })

  it('is off with editable="false", as Vue writes it', async () => {
    expect(await pages(await open({ page: '10', editable: 'false' }))).toEqual([10, 11])
  })
})

describe('marks', () => {
  const marks = 'v.marks = [{ page: 11, sku: "a", x: 0.8, y: 0.93, w: 0.1, h: 0.03 }, { page: 11, sku: "b", x: 0.4, y: 0.5, w: 0.1, h: 0.03 }];'

  it('open near a corner without turning the page', async () => {
    const page = await open({ page: '10' }, {}, marks)
    const mark = await page.locator('rx-flipbook .mark[data-sku=a]').boundingBox()
    if (!mark) throw new Error('no mark')
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2)
    await settled(page, [10, 11])
    expect(await page.locator('rx-flipbook .pop').count()).toBe(1)
  })

  it.each(['on', 'off'])('keep the keys working after a turn, flip %s', async (flip) => {
    const page = await open({ page: '10', flip }, {}, marks)
    await page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLElement>('.mark')?.focus())
    for (const expected of [[12, 13], [14, 15]]) {
      await page.keyboard.press('ArrowRight')
      await settled(page, expected)
    }
  })

  it('show an article that becomes known while they are open', async () => {
    const page = await open({ page: '10' }, {}, marks)
    await page.locator('rx-flipbook .mark[data-sku=b]').click()
    await page.evaluate(() => { window.v.articles = { b: { name: 'Socket', price: '3.20 €', orderable: true } } })
    expect(await page.locator('rx-flipbook .pop').textContent()).toContain('3.20 €')
  })

  it('open with a tap on a phone', async () => {
    const page = await open({ page: '11' }, PHONE, marks)
    await page.locator('rx-flipbook .mark[data-sku=b]').tap()
    await settled(page, [11])
    expect(await page.locator('rx-flipbook .pop').count()).toBe(1)
  })

  it('never run a script from article data', async () => {
    const page = await open({ page: '10' }, {}, `${marks} v.articles = { a: { name: 'A', url: 'javascript:window.ran=1' } }`)
    await page.evaluate(() => window.v.shadowRoot?.querySelector<HTMLElement>('.article[data-sku=a] .article__text')?.click())
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => [window.ran, window.log.find(([name]) => name === 'article-open')?.[1]])).toEqual([undefined, { sku: 'a', page: 11 }])
  })
})
