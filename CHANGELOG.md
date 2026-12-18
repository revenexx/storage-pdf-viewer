# @revenexx/storage-pdf-viewer

## 0.3.0

### Minor Changes

- 733fe3e: The host's `actions` can stand in the article list, for example to put articles on a shopping list.
  
  - `inList` adds a button to every row, `allLabel` one above the list for all articles of the open pages. The latter arrives as `article-action-many`.
  - `offered` says for which articles an action is shown.
  - `article-action` carries the `quantity` entered.
  - New icon `list`.

## 0.2.0

### Minor Changes

- 8d3d304: The box of an article and the article list do more.
  
  - The box names the number and its page, offers "View article", the cart with a quantity, a search for the number in the whole catalogue, and choices of the host's own: `actions`, reported as `article-action`.
  - The list is grouped by page and within a page by family, with a count. Every orderable row has a quantity and "Add"; "Add all to cart" sends them together as `add-many-to-cart`. "Save pages" sits in the list as well.
  - The list stands on the right or below (`list-position`). The reader switches it in the list, and the choice is kept.
  - In a row the number comes first, the name below it.

## 0.1.1

### Patch Changes

- 562281e: `src`, `mode`, `flip`, `target` and `editable` can be set as properties too. Before, `element.src = …` did nothing, so a framework that binds properties never loaded the document.

## 0.1.0

### Minor Changes

- d4315b1: First release: `<rx-flipbook>` with page curl, zoom, search, table of contents, saved pages, print, article marks and an article list.
