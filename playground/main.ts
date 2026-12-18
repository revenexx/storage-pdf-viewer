import '../src/index'
import type { FlipbookEvents } from '../src/index'
import { articlesFor, marks } from './catalogue'

const viewer = document.querySelector('rx-flipbook')!

// 1. The marks: where which article is printed.
viewer.marks = marks

// 2. The articles of the open pages, loaded when they are needed.
viewer.addEventListener('page-change', (event) => {
  const skus = viewer.marks.filter(mark => event.detail.pages.includes(mark.page)).map(mark => mark.sku)
  viewer.articles = { ...viewer.articles, ...articlesFor(skus) }
})

// 3. What the reader does is the host's business.
viewer.addEventListener('add-to-cart', event => console.log('to the cart', event.detail.sku, event.detail.quantity))
viewer.addEventListener('add-many-to-cart', event => console.log('to the cart', event.detail.items))

// 4. Further choices for an article; the host decides what they do.
viewer.actions = [
  { id: 'shop-search', label: 'Search the shop', icon: 'search' },
  { id: 'mail', label: 'Request by e-mail', hint: 'to orders@example.com', icon: 'mail' },
  { id: 'list', label: 'Put on a list', allLabel: 'All on a list', icon: 'list', inList: true, offered: sku => sku in viewer.articles },
]
viewer.addEventListener('article-action', (event) => {
  if (event.detail.id === 'mail') window.location.href = `mailto:orders@example.com?subject=${encodeURIComponent(event.detail.sku)}`
})

// 5. In edit mode the host keeps the marks.
viewer.addEventListener('mark-create', (event) => {
  viewer.marks = [...viewer.marks, { ...event.detail, sku: 'NEW', unknown: true }]
})
viewer.addEventListener('mark-select', (event) => {
  viewer.marks = viewer.marks.filter(mark => mark !== event.detail.mark)
})

// Everything below belongs to the playground itself.
const log = document.querySelector('#log')!
const names: (keyof FlipbookEvents)[] = ['ready', 'page-change', 'article-open', 'add-to-cart', 'add-many-to-cart', 'article-action', 'article-action-many', 'mark-select', 'mark-create', 'error']
for (const name of names) viewer.addEventListener(name, event => log.prepend(`${name} ${JSON.stringify((event as CustomEvent).detail)}\n`))

const options = document.querySelector<HTMLFormElement>('#options')!
options.addEventListener('input', () => {
  const values = new FormData(options)
  for (const name of ['mode', 'flip', 'lang']) viewer.setAttribute(name, String(values.get(name)))
  viewer.toggleAttribute('editable', values.has('editable'))
  viewer.style.setProperty('--rx-flipbook-accent', String(values.get('accent')))
})
