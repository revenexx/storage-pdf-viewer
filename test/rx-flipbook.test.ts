import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RxFlipbook, TAG_NAME } from '../src/index'

const PAGES = 45
const requests: URL[] = []
let answer: (url: URL) => Response | undefined

function files(url: URL): Response {
  const kind = url.searchParams.get('d')
  if (kind === 'manifest') {
    return Response.json({ format: 1, revision: 'r1', page_count: PAGES, text_block_pages: 20, pages: Array.from({ length: PAGES }, () => [595, 842]) })
  }
  if (kind === 'outline') return Response.json([{ title: 'Schalter', level: 0, page: 10 }, { title: '<b>Lampen</b>', level: 1, page: 30 }])
  const block = Number(url.searchParams.get('n'))
  return Response.json(Object.fromEntries(Array.from({ length: 20 }, (_, index) => (block - 1) * 20 + index + 1)
    .map(page => [page, [[0.1, 0.1, 0.1, 0.02, 'Seite'], [0.3, 0.1, 0.1, 0.02, `Nr${page}`]]])))
}

const $ = <T extends HTMLElement>(element: RxFlipbook, selector: string) => element.shadowRoot?.querySelector<T>(selector) as T
const all = (element: RxFlipbook, selector: string) => [...element.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []]
const event = (element: HTMLElement, name: string) => new Promise<CustomEvent>(resolve => element.addEventListener(name, resolve as EventListener, { once: true }))

/** Without the curl: jsdom has no layout for it. */
async function open(attributes: Record<string, string> = {}, before?: (element: RxFlipbook) => void): Promise<RxFlipbook> {
  const element = document.createElement(TAG_NAME)
  for (const [name, value] of Object.entries({ src: 'https://cdn.test/k.pdf', flip: 'off', lang: 'en', ...attributes })) element.setAttribute(name, value)
  before?.(element)
  const ready = event(element, 'ready')
  document.body.append(element)
  await ready
  return element
}

beforeEach(() => {
  requests.length = 0
  answer = () => undefined
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input)
    requests.push(url)
    return answer(url) ?? files(url)
  }))
})
afterEach(() => {
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

describe('pages', () => {
  it('opens the page it is told to, as a spread', async () => {
    const element = await open({ page: '10' })
    expect(element.pageCount).toBe(PAGES)
    expect(element.pages).toEqual([10, 11])
    expect(all(element, '.desk .sheet').map(sheet => sheet.dataset.page)).toEqual(['10', '11'])
  })

  it('shows the cover and an even last page alone', async () => {
    const element = await open()
    expect(element.pages).toEqual([1])
    element.goTo(999)
    expect(element.pages).toEqual([44, 45])
  })

  it('turns by spreads and reports it', async () => {
    const element = await open()
    const changed = event(element, 'page-change')
    $(element, '.turn--next').click()
    expect((await changed).detail).toEqual({ page: 2, pages: [2, 3] })
    $(element, '.turn--next').click()
    expect(element.pages).toEqual([4, 5])
    $(element, '.turn--prev').click()
    expect(element.pages).toEqual([2, 3])
  })

  it('shows single pages on request', async () => {
    const element = await open({ mode: 'single', page: '10' })
    expect(element.pages).toEqual([10])
  })

  it('asks for files of the revision in the manifest, never for the PDF', async () => {
    const source = vi.spyOn(HTMLImageElement.prototype, 'src', 'set')
    await open({ page: '2' })
    const images = source.mock.calls.map(([address]) => new URL(address))
    source.mockRestore()
    expect(images.length).toBeGreaterThan(0)
    for (const url of [...images, ...requests]) expect(url.searchParams.get('d')).toBeTruthy()
    for (const url of images) expect(url.searchParams.get('v')).toBe('r1')
  })
})

describe('a signed address', () => {
  const src = 'https://cdn.test/k.pdf?expires=1&signature=old'

  it('keeps its signature for every file', async () => {
    await open({ src })
    expect(requests.every(url => url.searchParams.get('signature') === 'old')).toBe(true)
  })

  it('is renewed once when it ran out', async () => {
    const renew = vi.fn(async () => src.replace('old', 'new'))
    const element = await open({ src }, (viewer) => { viewer.renewSrc = renew })
    answer = url => url.searchParams.get('signature') === 'old' ? new Response('', { status: 403 }) : undefined
    expect(await element.search('Nr33')).toHaveLength(1)
    expect(renew).toHaveBeenCalledTimes(1)
  })

  it('reports that the reader may not see the document', async () => {
    answer = () => new Response('', { status: 403 })
    const element = document.createElement(TAG_NAME)
    element.setAttribute('src', src)
    const failed = event(element, 'error')
    document.body.append(element)
    expect((await failed).detail).toEqual({ reason: 'forbidden' })
  })
})

describe('a source that changes or fails', () => {
  it('forgets the search of the last document', async () => {
    const element = await open()
    expect(await element.search('Nr33')).toHaveLength(1)
    $(element, '[data-tab=search]').click()
    expect(all(element, '[data-hit]')).toHaveLength(1)
    const ready = event(element, 'ready')
    element.setAttribute('src', 'https://cdn.test/other.pdf')
    await ready
    expect(all(element, '[data-hit]')).toHaveLength(0)
  })

  it('says when pages could not be searched', async () => {
    const element = await open()
    answer = url => url.searchParams.get('d') === 'text' ? new Response('', { status: 500 }) : undefined
    $(element, '[data-tab=search]').click()
    await element.search('Nr33')
    expect($(element, '.panel').textContent).toContain('Not all pages could be searched')
  })

  it('loads the contents again after a failure', async () => {
    const element = await open()
    answer = url => url.searchParams.get('d') === 'outline' ? new Response('', { status: 500 }) : undefined
    $(element, '[data-tab=contents]').click()
    await vi.waitFor(() => expect($(element, '.panel').textContent).toContain('could not be loaded'))
    answer = () => undefined
    $(element, '[data-tab=contents]').click()
    await vi.waitFor(() => expect(all(element, '.panel .row')).toHaveLength(2))
  })
})

describe('the host', () => {
  it('may set properties before the element is defined', async () => {
    const element = document.createElement('rx-flipbook-late') as RxFlipbook
    const renew = async () => 'https://cdn.test/k.pdf'
    const marks = [{ page: 5, sku: '1', x: 0, y: 0, w: 0.1, h: 0.1 }]
    Object.assign(element, { marks, renewSrc: renew, page: 5 })
    element.setAttribute('src', 'https://cdn.test/k.pdf')
    element.setAttribute('flip', 'off')
    document.body.append(element)
    const ready = event(element, 'ready')
    customElements.define('rx-flipbook-late', class extends RxFlipbook {})
    await ready
    expect(element.marks).toEqual(marks)
    expect(element.renewSrc).toBe(renew)
    expect(element.pages).toEqual([4, 5])
    expect(all(element, '.mark')).toHaveLength(1)
  })

  it('may set src and the other attributes as properties', async () => {
    const element = await open()
    const loaded = event(element, 'ready')
    element.src = 'https://cdn.test/other.pdf'
    await loaded
    expect(element.getAttribute('src')).toBe('https://cdn.test/other.pdf')
    expect(requests.at(-1)?.pathname).toBe('/other.pdf')
    element.mode = 'single'
    element.editable = true
    expect([element.getAttribute('mode'), element.hasAttribute('editable'), element.pages]).toEqual(['single', true, [1]])
    element.editable = false
    element.target = ''
    expect([element.hasAttribute('editable'), element.hasAttribute('target')]).toEqual([false, false])
  })

  it('takes src set as a property before the element is defined', async () => {
    const element = document.createElement('rx-flipbook-early') as RxFlipbook
    Object.assign(element, { src: 'https://cdn.test/early.pdf', flip: 'off' })
    document.body.append(element)
    const ready = event(element, 'ready')
    customElements.define('rx-flipbook-early', class extends RxFlipbook {})
    await ready
    expect(element.getAttribute('src')).toBe('https://cdn.test/early.pdf')
  })

  it('may set articles without taking the focus away', async () => {
    const element = await open({ page: '2' }, (viewer) => { viewer.marks = [{ page: 2, sku: '1', x: 0, y: 0, w: 0.1, h: 0.1 }] })
    const focused = () => element.shadowRoot?.activeElement as HTMLElement
    $(element, '.mark').focus()
    element.articles = { 1: { name: 'Switch' } }
    expect(focused().className).toContain('mark')
    expect(focused().getAttribute('aria-label')).toContain('Switch')
    $(element, '.article__text').focus()
    element.articles = { 1: { name: 'Socket' } }
    expect(focused().textContent).toContain('Socket')
  })
})

describe('articles', () => {
  const marks = [
    { page: 2, sku: '100', x: 0.1, y: 0.1, w: 0.1, h: 0.02 },
    { page: 3, sku: '200', x: 0.1, y: 0.2, w: 0.1, h: 0.02 },
    { page: 3, sku: '200', x: 0.1, y: 0.3, w: 0.1, h: 0.02 },
    { page: 9, sku: '300', x: 0.1, y: 0.3, w: 0.1, h: 0.02 },
  ]
  const withArticles = (viewer: RxFlipbook) => {
    viewer.marks = marks
    viewer.articles = { 100: { name: 'Schalter', family: 'Serie A', orderable: true, step: 5, price: '3,20 €' }, 200: { name: '<img src=x onerror=alert(1)>' } }
  }
  const tap = (element: HTMLElement) => {
    for (const name of ['pointerdown', 'pointerup']) element.dispatchEvent(new MouseEvent(name, { bubbles: true, composed: true, clientX: 5, clientY: 5 }))
  }

  it('lists each article of the open pages once, by page and family', async () => {
    const element = await open({ page: '2' }, withArticles)
    expect(all(element, '.article').map(row => row.dataset.sku)).toEqual(['100', '200'])
    expect(all(element, '.page-group__head').map(head => head.textContent)).toEqual(['Page 21 articles', 'Page 31 articles'])
    expect(all(element, '.family').map(heading => heading.textContent)).toEqual(['Serie A'])
    expect($(element, '.list .count').textContent).toBe('2')
    element.goTo(20)
    expect(all(element, '.article')).toHaveLength(0)
  })

  it('adds a row with its quantity, and all rows at once', async () => {
    const element = await open({ page: '2' }, (viewer) => {
      withArticles(viewer)
      viewer.articles = { ...viewer.articles, 200: { name: 'Dose', orderable: true } }
    })
    const quantity = $<HTMLInputElement>(element, '.article[data-sku="100"] .quantity')
    quantity.value = '7'
    const one = event(element, 'add-to-cart')
    $(element, '.article[data-sku="100"] .article__buy .button').click()
    expect((await one).detail).toEqual({ sku: '100', quantity: 10, page: 2 })
    const many = event(element, 'add-many-to-cart')
    $(element, '.list__tools .button').click()
    expect((await many).detail.items).toEqual([{ sku: '100', quantity: 10, page: 2 }, { sku: '200', quantity: 1, page: 3 }])
  })

  it('offers the host\'s actions and a search for the number in its box', async () => {
    const element = await open({ page: '2' }, (viewer) => {
      withArticles(viewer)
      viewer.actions = [{ id: 'mail', label: 'Request by e-mail', hint: 'to orders@example.com', icon: 'mail' }, { id: 'broken' } as never]
    })
    tap($(element, '.mark[data-sku="100"]'))
    expect($(element, '.pop__head small').textContent).toBe('Art. no. 100 · Page 2')
    expect(all(element, '.pop__item').map(item => item.querySelector('strong')?.textContent))
      .toEqual(['View article', 'Add to cart', 'Request by e-mail', 'Search the catalogue'])
    const chosen = event(element, 'article-action')
    all(element, '.pop__item')[2]?.click()
    expect((await chosen).detail).toEqual({ id: 'mail', sku: '100', quantity: 5, page: 2 })
    tap($(element, '.mark[data-sku="100"]'))
    all(element, '.pop__item').at(-1)?.click()
    expect($<HTMLInputElement>(element, '.query input').value).toBe('100')
    expect($(element, '[data-tab=search]').getAttribute('aria-selected')).toBe('true')
  })

  it('offers an action of the host in the rows and for all articles, where the host says so', async () => {
    const element = await open({ page: '2' }, (viewer) => {
      withArticles(viewer)
      viewer.marks = [...marks, { page: 3, sku: '999', x: 0.1, y: 0.5, w: 0.1, h: 0.02 }]
      viewer.actions = [
        { id: 'list', label: 'On a list', allLabel: 'All on a list', icon: 'list', inList: true, offered: sku => sku in viewer.articles },
        { id: 'mail', label: 'Request by e-mail' },
      ]
    })
    expect(all(element, '.article__action').map(button => button.closest<HTMLElement>('.article')?.dataset.sku)).toEqual(['100', '200'])
    $<HTMLInputElement>(element, '.article[data-sku="100"] .quantity').value = '7'
    const one = event(element, 'article-action')
    $(element, '.article[data-sku="100"] .article__action').click()
    expect((await one).detail).toEqual({ id: 'list', sku: '100', quantity: 10, page: 2 })
    // Cannot be ordered, but can be noted.
    expect($(element, '.article[data-sku="200"] .quantity')).toBeNull()
    const many = event(element, 'article-action-many')
    expect(all(element, '.list__actions .pill').map(button => button.textContent)).toEqual(['All on a list'])
    $(element, '.list__actions .pill').click()
    expect((await many).detail).toEqual({ id: 'list', items: [{ sku: '100', quantity: 10, page: 2 }, { sku: '200', quantity: 1, page: 3 }] })
    tap($(element, '.mark[data-sku="999"]'))
    expect(all(element, '.pop__item strong').map(label => label.textContent)).not.toContain('On a list')
    element.goTo(20)
    expect($(element, '.list__actions .pill').hidden).toBe(true)
  })

  it('keeps the focus on an action and takes actions away again', async () => {
    const element = await open({ page: '2' }, (viewer) => {
      withArticles(viewer)
      viewer.actions = [{ id: 'list', label: 'On a list', allLabel: 'All', inList: true }]
    })
    $(element, '.article[data-sku="200"] .article__action').focus()
    element.articles = { ...element.articles, 200: { name: 'Dose' } }
    expect(element.shadowRoot?.activeElement?.getAttribute('aria-label')).toBe('On a list: Dose')
    element.actions = []
    expect(all(element, '.article__action, .list__actions .pill')).toHaveLength(0)
  })

  it('puts the list below on request and keeps the choice', async () => {
    const element = await open({ page: '2' }, withArticles)
    expect($(element, '.root').classList.contains('root--bottom')).toBe(false)
    $(element, '[data-position=bottom]').click()
    expect($(element, '.root').classList.contains('root--bottom')).toBe(true)
    element.remove()
    const again = await open({ page: '2', 'list-position': 'right' }, withArticles)
    expect(again.listPosition).toBe('bottom')
  })

  it('saves the open pages from the list', async () => {
    const element = await open({ page: '2' }, withArticles)
    $(element, '.list__tools .pill').click()
    expect($(element, '.icon--star').getAttribute('aria-pressed')).toBe('true')
    expect($(element, '.list__tools .pill').textContent).toBe('Pages saved')
  })

  it('shows names as text, never as markup', async () => {
    const element = await open({ page: '2' }, withArticles)
    expect(all(element, 'img[onerror]')).toHaveLength(0)
    expect($(element, '[data-sku="200"] strong').textContent).toContain('<img')
  })

  it('opens an article from its mark and adds it to the cart', async () => {
    const element = await open({ page: '2' }, withArticles)
    tap($(element, '.mark[data-sku="100"]'))
    expect($(element, '.pop').textContent).toContain('3,20 €')
    const added = event(element, 'add-to-cart')
    $(element, '.pop .button:not(.button--quiet)').click()
    expect((await added).detail).toEqual({ sku: '100', quantity: 5, page: 2 })
    expect($(element, '.pop')).toBeNull()
  })

  it('lets the host open the article', async () => {
    const element = await open({ page: '2' }, withArticles)
    element.addEventListener('article-open', e => e.preventDefault())
    const opened = event(element, 'article-open')
    $(element, '.article[data-sku="100"] .article__text').click()
    expect((await opened).detail).toMatchObject({ sku: '100', page: 2 })
  })

  it('leaves the side panel alone when the list is closed', async () => {
    const element = await open({ page: '2' }, withArticles)
    expect($(element, '.side').hidden).toBe(true)
    $(element, '.list__head .icon').click()
    expect($(element, '.list').hidden).toBe(true)
    expect($(element, '.side').hidden).toBe(true)
    $(element, '.reopen').click()
    expect($(element, '.list').hidden).toBe(false)
  })

  it('hands a mark to the host when it is editable', async () => {
    const element = await open({ page: '2', editable: '' }, withArticles)
    expect(element.pages).toEqual([2])
    const selected = event(element, 'mark-select')
    tap($(element, '.mark'))
    expect((await selected).detail.mark).toEqual(marks[0])
    expect($(element, '.pop')).toBeNull()
  })
})

describe('search, contents and saved pages', () => {
  it('finds text in the whole document and goes there', async () => {
    const element = await open()
    const input = $<HTMLInputElement>(element, '.query input')
    input.value = 'Nr33'
    $<HTMLFormElement>(element, 'form').dispatchEvent(new Event('submit', { cancelable: true }))
    await vi.waitFor(() => expect(element.pages).toEqual([32, 33]))
    expect(all(element, '[data-hit]')).toHaveLength(1)
    expect(all(element, '.hit--active')).toHaveLength(1)
  })

  it('shows the table of contents as text', async () => {
    const element = await open()
    $(element, '[data-tab=contents]').click()
    await vi.waitFor(() => expect(all(element, '.panel .row')).toHaveLength(2))
    expect(all(element, '.panel b')).toHaveLength(0)
    all(element, '.panel .row')[1]?.click()
    expect(element.pages).toEqual([30, 31])
  })

  it('remembers saved pages, whatever the signature', async () => {
    const first = await open({ page: '4', src: 'https://cdn.test/k.pdf?signature=a' })
    $(first, '.icon--star').click()
    first.remove()
    const second = await open({ page: '4', src: 'https://cdn.test/k.pdf?signature=b' })
    expect($(second, '.icon--star').getAttribute('aria-pressed')).toBe('true')
  })
})
