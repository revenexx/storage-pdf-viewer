<div align="center">

# @revenexx/storage-pdf-viewer

**A PDF as a flipbook, with articles you can click.**
Point the `<rx-flipbook>` web component at a PDF in revenexx Storage and get a catalogue that turns
its pages, can be searched, and leads from a printed article number to the product. It works in Vue,
React, Nuxt and plain HTML.

[![npm version](https://img.shields.io/npm/v/@revenexx/storage-pdf-viewer?color=2B90B6)](https://www.npmjs.com/package/@revenexx/storage-pdf-viewer)
[![npm downloads](https://img.shields.io/npm/dm/@revenexx/storage-pdf-viewer?color=2B90B6)](https://www.npmjs.com/package/@revenexx/storage-pdf-viewer)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

![An open catalogue: two pages with framed article numbers, a box with price and cart button for one of them, and the list of all articles on both pages](https://raw.githubusercontent.com/revenexx/storage-pdf-viewer/main/docs/flipbook.png)

</div>

---

## Why

- **One element, any framework.** `<rx-flipbook>` is a standard custom element. Data goes in as
  attributes and properties, what the reader does comes out as events.
- **The PDF stays where it is.** The viewer loads an image per page and the words, never the file.
  A catalogue of 600 pages opens as fast as one of 20.
- **Article numbers are links.** You say which number is printed where. The viewer frames it, lists
  all articles of the open pages and offers the cart.
- **Search finds numbers as they are printed.** `08834500` finds "088 345 00".
- **It knows nothing about your shop.** Names, prices and stock are yours. The viewer formats no
  money and calls no API but storage.
- **Nothing from third parties.** One file of about 32 kB (gzip), no runtime dependencies, no CDN, no
  tracking.

The reader also gets zoom with selectable text, thumbnails, a table of contents, saved pages,
printing, links to a page, keyboard and touch, in English and German.

## Contents

- [Try it in a minute](#try-it-in-a-minute)
- [Installation](#installation)
- [Quick start](#quick-start)
- [How it fits together](#how-it-fits-together)
- [Framework usage](#framework-usage) · [Nuxt](#nuxt) · [Vue](#vue) · [React](#react) · [Plain HTML](#plain-html)
- [Attributes](#attributes) · [Properties](#properties) · [Methods](#methods) · [Events](#events)
- [Articles on the page](#articles-on-the-page)
- [Private files](#private-files)
- [Sizing](#sizing)
- [TypeScript](#typescript)
- [Troubleshooting](#troubleshooting)
- [Compatibility](#compatibility)
- More: [Recipes](./docs/recipes.md) · [Theming](./docs/theming.md) · [File format](./docs/contract.md)

## Try it in a minute

No account and no PDF needed, the playground draws its own catalogue:

```bash
git clone https://github.com/revenexx/storage-pdf-viewer.git
cd storage-pdf-viewer
pnpm install && pnpm dev
```

[`playground/main.ts`](./playground/main.ts) is a complete integration in about 25 lines.

## Installation

```bash
npm i @revenexx/storage-pdf-viewer     # or pnpm add / yarn add
```

## Quick start

**1. Have the PDF rendered, once.** Upload it to revenexx Storage and ask for its pages:

```bash
curl -X POST https://api.revenexx.com/v1/storage/assets/$ASSET_ID/document \
  -H "X-Revenexx-Api-Key: $KEY" -H "X-Revenexx-Tenant: $TENANT"
```

The same address with `GET` answers `rendering`, then `ready`. Expect a few minutes for several
hundred pages. Do this on your server: the key does not belong in a page.

**2. Show it.** Importing the package registers the element:

```html
<script type="module">
  import '@revenexx/storage-pdf-viewer'
</script>

<div style="height: 80vh">
  <rx-flipbook src="https://shop.example.com/cdn/catalogues/2027.pdf"></rx-flipbook>
</div>
```

`src` is the delivery address of the PDF itself, without `?d=`. The element fills its parent, so
[the parent needs a height](#sizing).

That is a working flipbook. Clickable articles are [the next step](#articles-on-the-page).

## How it fits together

```
PDF ──► revenexx Storage ──► page images, words, table of contents
                                       │
                                       ▼
your shop ── marks, articles ──►  <rx-flipbook>  ── page-change, add-to-cart, article-open ──► your shop
```

| Who | Knows |
|---|---|
| Storage | pages, and which word stands where |
| Your shop | which number is which article, what it costs, who may see it |
| `<rx-flipbook>` | how to show it |

If you use the revenexx app **Documents**, it finds the article numbers in a catalogue for you and
answers where they are: see [Recipes](./docs/recipes.md#with-the-revenexx-documents-app).

## Framework usage

### Nuxt

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@revenexx/storage-pdf-viewer/nuxt'],
})
```

The module registers the element in the browser and tells Vue that it is a custom element. Server
rendering works: the server sends the empty tag, the browser fills it.

```vue
<script setup lang="ts">
import type { Article, FlipbookEvents, Mark } from '@revenexx/storage-pdf-viewer'

const page = ref(1)
const marks = ref<Mark[]>([])
const articles = ref<Record<string, Article>>({})

function onPage(event: CustomEvent<FlipbookEvents['page-change']>) {
  page.value = event.detail.page
}
</script>

<template>
  <div style="height: 80vh">
    <rx-flipbook
      src="/cdn/catalogues/2027.pdf"
      :page="page"
      .marks="marks"
      .articles="articles"
      @page-change="onPage"
    />
  </div>
</template>
```

> **Mind the dot.** `.marks` sets a property. `:marks` would put `[object Object]` into the HTML the
> server sends.

### Vue

Without Nuxt, import the package and name the element in the Vue plugin:

```ts
// vite.config.ts
vue({ template: { compilerOptions: { isCustomElement: tag => tag === 'rx-flipbook' } } })
```

```ts
// main.ts
import '@revenexx/storage-pdf-viewer'
```

The template is the same as for Nuxt.

### React

A ref works in every version:

```tsx
import { useEffect, useRef } from 'react'
import '@revenexx/storage-pdf-viewer'
import type { Article, Mark, RxFlipbook } from '@revenexx/storage-pdf-viewer'

export function Catalogue({ src, marks, articles, onAdd }: {
  src: string, marks: Mark[], articles: Record<string, Article>, onAdd: (sku: string, quantity: number) => void
}) {
  const ref = useRef<RxFlipbook>(null)

  useEffect(() => { if (ref.current) ref.current.marks = marks }, [marks])
  useEffect(() => { if (ref.current) ref.current.articles = articles }, [articles])
  useEffect(() => {
    const viewer = ref.current
    const add = (event: Event) => {
      const { sku, quantity } = (event as CustomEvent).detail
      onAdd(sku, quantity)
    }
    viewer?.addEventListener('add-to-cart', add)
    return () => viewer?.removeEventListener('add-to-cart', add)
  }, [onAdd])

  // @ts-expect-error React does not know the element
  return <div style={{ height: '80vh' }}><rx-flipbook ref={ref} src={src} /></div>
}
```

With server components, put `'use client'` at the top of the file.

### Plain HTML

```html
<script type="module" src="https://unpkg.com/@revenexx/storage-pdf-viewer"></script>

<div style="height: 80vh">
  <rx-flipbook id="catalogue" src="https://shop.example.com/cdn/catalogues/2027.pdf"></rx-flipbook>
</div>

<script type="module">
  const viewer = document.querySelector('#catalogue')
  viewer.addEventListener('page-change', event => console.log(event.detail.pages))
</script>
```

For production, host the file yourself or pin a version.

## Attributes

All of them may change at any time.

| Attribute | Default | Meaning |
|---|---|---|
| `src` | | Delivery address of the PDF, with its signature if it is private. **Required.** |
| `page` | `1` | Page to open. |
| `mode` | `spread` | `spread` shows two pages, `single` one. Narrow screens always show one. |
| `flip` | `on` | `off` switches the page curl off. Readers who prefer less motion never see it. |
| `target` | | Article number to highlight, for example when the reader comes from its product page. |
| `lang` | language of the page | `en` or `de`. |
| `storage-key` | the address | Name under which the reader's saved pages are kept in the browser. |
| `editable` | off | Marks can be drawn and selected, see [Recipes](./docs/recipes.md#let-someone-correct-the-marks). |
| `list-position` | `right` | Where the article list stands: `right` or `bottom`. The reader can switch it in the list; that choice is kept in the browser and wins. |

## Properties

| Property | Type | Meaning |
|---|---|---|
| `marks` | `Mark[]` | Which article is printed where. |
| `articles` | `Record<string, Article>` | What you know about the articles, by number. |
| `renewSrc` | `() => Promise<string>` | Answers a fresh `src` when a signed one ran out. |
| `linkFor` | `(page: number) => string` | Builds the link the reader copies. Default: this page with `#p=50`. |
| `page` | `number` | The open page. Setting it goes there. |
| `pages` | `number[]` | The open pages, one or two. Read only. |
| `pageCount` | `number` | Read only, `0` until `ready`. |
| `src`, `mode`, `flip`, `target` | `string` | The attributes of the same name. Setting one sets the attribute. |
| `editable` | `boolean` | The attribute `editable`. |
| `listPosition` | `'right' \| 'bottom'` | Where the list stands now. Setting it sets the attribute `list-position`. |
| `actions` | `ArticleAction[]` | Further choices for an article, see [Articles on the page](#articles-on-the-page). |

You can set them before or after the element is in the page. Without `linkFor`, a viewer opens the page
its own copied links name (`#p=50`). That wins over `page`.

## Methods

| Method | Meaning |
|---|---|
| `goTo(page)` | Opens a page. |
| `search(query)` | Searches the whole document and answers the hits. |

## Events

All events bubble and cross shadow roots. The data is in `event.detail`.

| Event | Detail | When |
|---|---|---|
| `page-change` | `page`, `pages` | Other pages are open. Also once for the first ones, just before `ready`. |
| `ready` | `pageCount` | The document is shown. |
| `article-open` | `sku`, `page`, `url` | The reader wants to see an article. Then `url` is opened, unless you call `preventDefault()`. |
| `add-to-cart` | `sku`, `quantity`, `page` | The reader wants to buy it. The viewer does nothing else, the cart is yours. |
| `add-many-to-cart` | `items`: `{ sku, quantity, page }[]` | "Add all to cart" in the list: every orderable article of the open pages, with the quantity in its row. |
| `article-action` | `id`, `sku`, `quantity`, `page` | The reader chose one of your `actions` for an article. |
| `article-action-many` | `id`, `items`: `{ sku, quantity, page }[]` | The reader chose one of your `actions` for all articles of the open pages. |
| `mark-select` | `mark` | Editing: a mark was clicked. |
| `mark-create` | `page`, `x`, `y`, `w`, `h` | Editing: a mark was drawn. |
| `error` | `reason` | `load`, `format` or `forbidden`. The viewer shows a message and, where it helps, a retry button. |

It is fine to write `page-change` back into `page`, a store or the address bar.

## Articles on the page

Two pieces of data. **Marks** say where a number is printed, **articles** say what it is:

```ts
viewer.marks = [
  // Position relative to the page: 0 to 1, from the top left.
  { page: 50, sku: '08834500', x: 0.42, y: 0.11, w: 0.08, h: 0.01 },
]

viewer.articles = {
  '08834500': {
    name: 'Socket outlet',
    family: 'System 55',             // articles of a family share a heading
    image: 'https://…/08834500.jpg',
    price: '3.20 €',                 // ready to show
    availability: 'In stock',        // ready to show
    available: true,                 // shown in green
    url: '/p/08834500',
    orderable: true,                 // offers the cart
    step: 5,                         // in steps of five
  },
}
```

Everything in an article is optional. A mark without an article still works and shows its number.

Prices change and a catalogue has thousands of articles, so load only those of the open pages:

```ts
viewer.addEventListener('page-change', async ({ detail }) => {
  const skus = viewer.marks.filter(mark => detail.pages.includes(mark.page)).map(mark => mark.sku)
  const loaded = await loadArticles(skus)                 // your shop
  viewer.articles = { ...viewer.articles, ...loaded }
})

viewer.addEventListener('add-to-cart', ({ detail }) => cart.add(detail.sku, detail.quantity))
viewer.addEventListener('add-many-to-cart', ({ detail }) => cart.addAll(detail.items))
```

The list shows the articles of the open pages by page, and within a page by family. Each orderable
article has a quantity and "Add"; "Add all to cart" sends every orderable one at once.

The box of an article, opened from its mark, offers "View article", the cart, a search for the
number in the whole catalogue, and whatever you add. Your choices only arrive as an event, so the
viewer needs no address of yours:

```ts
viewer.actions = [
  { id: 'shop-search', label: 'Search the shop', icon: 'search' },
  { id: 'mail', label: 'Request by e-mail', hint: 'to orders@example.com', icon: 'mail' },
]
viewer.addEventListener('article-action', ({ detail }) => {
  if (detail.id === 'shop-search') location.href = `/search?q=${encodeURIComponent(detail.sku)}`
  if (detail.id === 'mail') location.href = `mailto:orders@example.com?subject=${encodeURIComponent(detail.sku)}`
})
```

`icon` is one of `search`, `mail`, `link`, `cart`, `tag`, `book`, `list`.

An action can stand in the list as well, for example a shopping list. `inList` puts a button into every
row, `allLabel` one above the list for all articles of the open pages. `offered` says for which
articles; it is asked again whenever `articles` or `actions` are set:

```ts
viewer.actions = [{
  id: 'list', label: 'Put on a list', icon: 'list',
  inList: true,
  allLabel: 'All on a list',
  offered: sku => sku in viewer.articles,
}]
viewer.addEventListener('article-action', ({ detail }) => lists.add([detail]))         // one, with its quantity
viewer.addEventListener('article-action-many', ({ detail }) => lists.add(detail.items)) // all of them
```

## Private files

A private PDF has a signed address that runs out. Give the viewer a way to get the next one:

```ts
const signedAddress = async () => (await fetch('/api/catalogue/7/link')).text()   // a route of your shop

viewer.setAttribute('src', await signedAddress())
viewer.renewSrc = signedAddress
```

One signature covers all files of the document. `renewSrc` is called when a file is refused, at most
every 30 seconds, and the reader notices nothing.

> Decide on your server who may read. An address with a signature opens the document for everyone who
> has it, until it runs out.

## Sizing

The element takes the size of its parent. A parent without a height gives it none:

```html
<!-- good: a definite height -->
<div style="height: 80vh"><rx-flipbook src="…"></rx-flipbook></div>

<!-- the viewer falls back to its smallest height, 320 px -->
<div><rx-flipbook src="…"></rx-flipbook></div>
```

Below 760 px of its own width, not of the window, it switches to the layout for phones.

## TypeScript

Types are included. `document.querySelector('rx-flipbook')` is an `RxFlipbook`, and the events know
their details:

```ts
viewer.addEventListener('add-to-cart', event => event.detail.quantity) // number
```

| Export | What it is |
|---|---|
| `RxFlipbook`, `TAG_NAME`, `register(name?)` | the element; `register` defines it under another name |
| `Mark`, `Article`, `Rect`, `FlipbookEvents` | what goes in and out |
| `Manifest`, `OutlineEntry`, `Word` | the files storage renders, see [File format](./docs/contract.md) |
| `findOnPage`, `normalize` | the search for one page, also usable on a server |

## Troubleshooting

| You see | Cause and fix |
|---|---|
| "The document could not be loaded" | The PDF was never rendered. Ask for it with `POST …/document` and wait for `ready`. If it was, open `src` with `?d=manifest` in the browser: it must answer JSON. |
| "You cannot view this document" | Storage answered 403. The signature is missing or ran out: set [`renewSrc`](#private-files). |
| A low box, or nothing | The parent has no height, see [Sizing](#sizing). |
| Two pages expected, one shown | The element is narrower than 760 px, or `editable` is set. |
| No frames and no article list | `marks` is empty, or was set as an attribute. It is a property. |
| `[object Object]` in the HTML | Vue: write `.marks` instead of `:marks`. |
| Vue: "Failed to resolve component: rx-flipbook" | Use the [Nuxt module](#nuxt) or set [`isCustomElement`](#vue). |
| A click on an article does nothing | `url` is missing, or is no `http(s)` address. Others are never opened. |
| Blocked by a Content Security Policy | Allow the delivery host in `connect-src` and `img-src`, and inline styles in `style-src`. |

## Compatibility

- Every browser with custom elements, container queries and `color-mix()`: Chrome and Edge 111,
  Firefox 113, Safari 16.2 or newer. The automatic tests run in Chrome only.
- Nuxt 3 and 4 for the module.
- The module can be imported on a server. It does nothing there.

## Contributing

[CONTRIBUTING.md](./CONTRIBUTING.md) has the setup, the checks and how a release is made.

## License

[MIT](./LICENSE) © revenexx. The page curl is [page-flip](https://github.com/Nodlik/StPageFlip) (MIT)
with our changes, see [THIRD-PARTY.md](./THIRD-PARTY.md).
