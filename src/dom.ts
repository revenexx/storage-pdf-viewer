type Child = Node | string | null | undefined | false
type Props = Record<string, unknown>

/**
 * Creates an element. `on…` is a listener, `class` the class name, everything
 * else an attribute. Texts are always set as text, never as markup: names of
 * articles and words of a PDF are foreign input.
 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue
    if (key.startsWith('on') && typeof value === 'function') element.addEventListener(key.slice(2), value as EventListener)
    else element.setAttribute(key, value === true ? '' : String(value))
  }
  for (const child of children) if (child) element.append(child)
  return element
}

const ICONS = {
  panel: 'M4 5h16v14H4zM9.5 5v14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  first: 'm17 18-6-6 6-6M7 6v12',
  prev: 'm15 18-6-6 6-6',
  next: 'm9 18 6-6-6-6',
  last: 'm7 18 6-6-6-6M17 6v12',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  single: 'M7 4h10v16H7z',
  spread: 'M3 5h9v14H3zM12 5h9v14h-9z',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  print: 'M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  star: 'm12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.700l5.600-.7z',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  close: 'M6 6l12 12M18 6 6 18',
  cart: 'M4 5h2l2 10h9l2-7H7M9.500 19h.01M16 19h.01',
  tag: 'M4 4h7l9 9-7 7-9-9zM8 8h.01',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  book: 'M12 6c-2-1.500-5-2-8-1.500V19c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6zM12 6v14.500',
  open: 'M7 17 17 7M9 7h8v8',
  right: 'M4 5h16v14H4zM14.500 5v14',
  bottom: 'M4 5h16v14H4zM4 14.500h16',
} as const

export type IconName = keyof typeof ICONS

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', ICONS[name])
  svg.append(path)
  return svg
}

export function place(element: HTMLElement, rect: { x: number, y: number, w: number, h: number }, side = 0): void {
  // Room at the sides only: printed lines stand too close for more above.
  element.style.left = `${(rect.x - side) * 100}%`
  element.style.top = `${rect.y * 100}%`
  element.style.width = `${(rect.w + 2 * side) * 100}%`
  element.style.height = `${rect.h * 100}%`
}
