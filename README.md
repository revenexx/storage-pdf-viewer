# @revenexx/storage-pdf-viewer

`<rx-flipbook>` shows a PDF from revenexx storage as a flipbook: turning pages,
zoom, text search, table of contents, saved pages, print, and marks on article
numbers with a list of the articles on the open pages.

It is a web component and works in Vue, React, Nuxt and plain HTML. It loads page
images and text that storage has rendered, never the PDF. It knows nothing about
products or carts: the page around it passes articles in and reacts to events.

## Install

```bash
pnpm add @revenexx/storage-pdf-viewer
```

```html
<script type="module">import '@revenexx/storage-pdf-viewer'</script>
<div style="height: 80vh">
  <rx-flipbook src="https://shop.example.com/cdn/catalogues/2027.pdf" lang="en"></rx-flipbook>
</div>
```

The element fills its parent, so the parent needs a height.

**Nuxt:** add `'@revenexx/storage-pdf-viewer/nuxt'` to `modules`.

The PDF must have been rendered once: `POST /v1/assets/{id}/document`.

## Attributes

| Attribute | Meaning |
|---|---|
| `src` | delivery address of the PDF, with its signature if it is private |
| `page` | page to open |
| `mode` | `spread` (default) or `single`; narrow screens always show one page |
| `flip` | `off` switches the page curl off; a reader who prefers less motion never sees it |
| `target` | article number to highlight |
| `lang` | `en` or `de`; default: the language of the page |
| `storage-key` | name under which saved pages are kept; default: the address |
| `editable` | marks can be drawn and selected, see below; `editable="false"` is off |

## Properties

```ts
viewer.marks = [{ page: 50, sku: '08834500', x: 0.42, y: 0.11, w: 0.08, h: 0.01 }]
viewer.articles = {
  '08834500': { name: 'Socket', family: 'System 55', image: '…', price: '3.20 €', availability: 'In stock', available: true, url: '/p/08834500', orderable: true, step: 5 },
}
viewer.renewSrc = async () => (await $fetch('/api/catalogue/7/link')).url
viewer.linkFor = page => `https://shop.example.com/catalogue/2027?page=${page}`
```

- Positions are relative to the page, 0 to 1, from the top left.
- Set `articles` again whenever you know more, for example after `page-change`.
- `renewSrc` is asked when a signed address ran out while the viewer is open, at most every 30 seconds.
- Without `linkFor` the copied link ends in `#p=50`, and a viewer on that page opens it.
  This wins over `page`.
- Only `http` and `https` addresses in `url` are opened and reported.
- `goTo(page)` and `search(query)` can be called.

## Events

| Event | Detail |
|---|---|
| `ready` | `pageCount` |
| `page-change` | `page`, `pages`. Also once before `ready`, for the first page |
| `article-open` | `sku`, `page`, `url`. Opens `url` unless you call `preventDefault()` |
| `add-to-cart` | `sku`, `quantity`, `page` |
| `mark-select` | `mark` (editable) |
| `mark-create` | `page`, `x`, `y`, `w`, `h` (editable) |
| `error` | `reason`: `load`, `format`, `forbidden` |

## Edit marks

With `editable` the viewer shows one page at a time. Drag on the page to draw a
mark (`mark-create`), click one to select it (`mark-select`). The page around it
keeps the data and sets `marks` again. A mark with `unknown: true` is red.

## Look

`--rx-flipbook-accent`, `--rx-flipbook-on-accent`, `--rx-flipbook-surface`,
`--rx-flipbook-background`, `--rx-flipbook-text`, `--rx-flipbook-radius`. The font
is the one of the page.

## Development

`pnpm test`, `pnpm lint`, `pnpm test:types`, `pnpm build`. `pnpm test:browser` checks
turning, touch and layout in an installed Chrome. Releases use changesets.
