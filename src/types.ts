/** Position on a page, relative to its size: 0 to 1, from the top left. */
export interface Rect { x: number, y: number, w: number, h: number }

/** A place on a page that stands for an article. */
export interface Mark extends Rect {
  /** Set by the host when marks can be edited. Comes back with the events. */
  id?: string
  page: number
  sku: string
  /** Editing only: no article with this number exists. */
  unknown?: boolean
}

/** What the host knows about an article. Everything but the name is optional. */
export interface Article {
  name?: string
  /** Articles with the same family are listed under one heading. */
  family?: string
  image?: string
  /** Ready to show, the viewer does not format money. */
  price?: string
  /** Ready to show, for example "In stock". */
  availability?: string
  available?: boolean
  url?: string
  /** Offer "add to cart". */
  orderable?: boolean
  /** Order in steps of this quantity. */
  step?: number
}

/**
 * A further choice for an article, offered by the host: a request by e-mail, a
 * search in the shop, a shopping list. The viewer only shows it and reports the
 * choice with `article-action`. It stands in the box of an article and, on
 * request, in the list.
 */
export interface ArticleAction {
  /** Comes back with the event. */
  id: string
  label: string
  /** A second, quieter line, for example the address a request goes to. */
  hint?: string
  icon?: 'search' | 'mail' | 'link' | 'cart' | 'tag' | 'book' | 'list'
  /** Also a button in every row of the article list. */
  inList?: boolean
  /** Also a button above the list, with this text, for all articles of the open pages. */
  allLabel?: string
  /** Whether it is offered for this article. Default: for every one. */
  offered?: (sku: string) => boolean
}

/** An article with the quantity the reader entered. */
export interface CartLine { sku: string, quantity: number, page: number }

export interface Manifest {
  format: number
  revision: string
  page_count: number
  text_block_pages: number
  /** Width and height of every page. */
  pages: [number, number][]
}

export interface OutlineEntry { title: string, level: number, page: number }

/** x, y, width, height, text */
export type Word = [number, number, number, number, string]

export interface FlipbookEvents {
  'ready': { pageCount: number }
  'page-change': { page: number, pages: number[] }
  'article-open': { sku: string, page: number, url?: string }
  'add-to-cart': CartLine
  /** "Add all to cart" in the list: every orderable article of the open pages. */
  'add-many-to-cart': { items: CartLine[] }
  /** One of the host's `actions` was chosen for an article. */
  'article-action': { id: string } & CartLine
  /** One of the host's `actions` was chosen for all articles of the open pages that it is offered for. */
  'article-action-many': { id: string, items: CartLine[] }
  'mark-select': { mark: Mark }
  'mark-create': { page: number } & Rect
  'error': { reason: 'load' | 'format' | 'forbidden' }
}
