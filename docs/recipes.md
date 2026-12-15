# Recipes

Patterns for `<rx-flipbook>`. `viewer` is the element:
`const viewer = document.querySelector('rx-flipbook')`. Server routes are written for Nuxt; any server
does.

- [With the revenexx Documents app](#with-the-revenexx-documents-app)
- ["In catalogue, page 50" on a product page](#in-catalogue-page-50-on-a-product-page)
- [The page in the address bar](#the-page-in-the-address-bar)
- [Open articles with your router](#open-articles-with-your-router)
- [Let someone correct the marks](#let-someone-correct-the-marks)
- [Search from outside](#search-from-outside)

## With the revenexx Documents app

The app keeps the catalogues of a shop, decides who may read them and finds the article numbers in
the PDF. Two routes of your server are enough, so that the key stays there:

```ts
// server/utils/documents.ts
export function documents<T>(path: string, options: object = {}) {
  const { revenexxKey, revenexxTenant } = useRuntimeConfig()
  return $fetch<T>(`https://api.revenexx.com/v1/documents${path}`, {
    headers: { 'X-Revenexx-Api-Key': revenexxKey, 'X-Revenexx-Tenant': revenexxTenant },
    // For a reader who is not signed in. Without it the app answers as to the merchant.
    query: { audience: 'customer' },
    ...options,
  })
}
```

```ts
// server/api/catalogues/[id]/link.post.ts
export default defineEventHandler(event =>
  documents<{ url: string }>(`/catalogs/${encodeURIComponent(getRouterParam(event, 'id')!)}/link`, { method: 'POST', body: {} }))
```

```ts
// server/api/catalogues/[id]/marks.get.ts
export default defineEventHandler(event =>
  documents(`/catalogs/${encodeURIComponent(getRouterParam(event, 'id')!)}/marks`, {
    query: { audience: 'customer', pages: String(getQuery(event).pages) },
  }))
```

For signed-in buyers, send their identity along the way your shop does for every other revenexx app.
Then the app also answers the catalogues meant for them.

In the page, marks are loaded with the pages, like the articles:

```ts
const base = `/api/catalogues/${id}`
const link = async () => (await $fetch<{ url: string }>(`${base}/link`, { method: 'POST' })).url

viewer.renewSrc = link
viewer.setAttribute('src', await link())

const loaded = new Set<number>()
viewer.addEventListener('page-change', async ({ detail }) => {
  const pages = detail.pages.filter(page => !loaded.has(page))
  if (!pages.length) return
  pages.forEach(page => loaded.add(page))

  const { items } = await $fetch<{ items: Mark[] }>(`${base}/marks`, { query: { pages: pages.join() } })
  viewer.marks = [...viewer.marks, ...items]
  viewer.articles = { ...viewer.articles, ...await loadArticles(items.map(mark => mark.sku)) }
})
```

One request may name up to 50 pages.

## "In catalogue, page 50" on a product page

The Documents app answers where an article is printed:

```
GET /v1/documents/catalogs/by-sku/08834500
→ { "items": [{ "catalog_id": "…", "title": "Catalogue 2027", "slug": "catalogue-2027", "pages": [50, 112] }] }
```

Link to the page and say which article is meant:

```html
<a href="/catalogues/catalogue-2027?page=50&article=08834500">Catalogue 2027, page 50</a>
```

```vue
<rx-flipbook :src="src" :page="route.query.page" :target="route.query.article" />
```

`target` frames the number on the page.

## The page in the address bar

Writing the page back is safe, the viewer recognises its own answer:

```ts
viewer.addEventListener('page-change', ({ detail }) => {
  history.replaceState(null, '', `?page=${detail.page}`)
})
viewer.linkFor = page => `${location.origin}${location.pathname}?page=${page}`
```

`linkFor` makes the button "copy link" use the same address.

## Open articles with your router

By default a click opens `article.url` with a full page load. In a single page app, take over:

```ts
viewer.addEventListener('article-open', (event) => {
  event.preventDefault()
  router.push(`/p/${event.detail.sku}`)
})
```

## Let someone correct the marks

With `editable` the viewer shows one page at a time. Dragging draws a mark, a click selects one. The
viewer only reports it. Your page keeps the marks and sets them again:

```ts
viewer.toggleAttribute('editable', true)

viewer.addEventListener('mark-create', async ({ detail }) => {
  const sku = await askForNumber()                       // your dialog
  if (sku) viewer.marks = [...viewer.marks, { ...detail, sku }]
})

viewer.addEventListener('mark-select', ({ detail }) => {
  if (confirm(`Remove ${detail.mark.sku}?`)) viewer.marks = viewer.marks.filter(mark => mark !== detail.mark)
})
```

A mark with `unknown: true` is red: the number is printed, but no such article exists. Give marks an
`id` to recognise them when you save.

## Search from outside

```ts
viewer.addEventListener('ready', async () => {
  const [hit] = await viewer.search('08834500')
  if (hit) viewer.goTo(hit.page)
}, { once: true })
```

Case, accents and separators do not matter. `search` answers at most 200 hits per page, with the text
around them (`before`, `match`, `after`) and their place on the page (`rects`).
