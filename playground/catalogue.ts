/**
 * A small made-up catalogue, drawn on the fly: the same files storage renders
 * from a PDF, and the marks and articles a shop would know.
 */
import type { Article, Manifest, Mark, OutlineEntry, Word } from '../src/types'

const WIDTH = 595
const HEIGHT = 842
const ROWS = 6

const CHAPTERS = [
  { title: 'Switches and sockets', color: '#2b6cb0', things: ['Socket outlet', 'Rocker switch', 'Dimmer', 'Cover frame', 'USB socket', 'Blind switch'] },
  { title: 'Lighting', color: '#b7791f', things: ['Panel light', 'Downlight', 'Wall light', 'LED strip', 'Track spot', 'Bollard light'] },
  { title: 'Tools', color: '#2f855a', things: ['Wire stripper', 'Crimping tool', 'Voltage tester', 'Cable knife', 'Screwdriver set', 'Torque driver'] },
]
const PER_CHAPTER = 6
export const PAGE_COUNT = 2 + CHAPTERS.length * PER_CHAPTER

interface Line { x: number, y: number, size: number, text: string, color?: string, bold?: boolean }
interface Item { sku: string, name: string, family: string, y: number }

const chapterOf = (page: number) => page < 2 || page === PAGE_COUNT ? undefined : CHAPTERS[Math.floor((page - 2) / PER_CHAPTER)]

/** Printed in groups, as catalogues do: "088 345 00". The article number is 08834500. */
const printed = (sku: string) => sku.replace(/^(\d{3})(\d{3})(\d{2})$/, '$1 $2 $3')

function itemsOf(page: number): Item[] {
  const chapter = chapterOf(page)
  if (!chapter) return []
  return Array.from({ length: ROWS }, (_, row) => {
    const thing = chapter.things[(page + row) % chapter.things.length] as string
    return { sku: String(8_000_000 + page * 1000 + row * 25).padStart(8, '0'), name: `${thing} ${100 + page * 10 + row}`, family: row < ROWS / 2 ? `System ${page}0` : `Line ${page}`, y: 150 + row * 105 }
  })
}

function linesOf(page: number): Line[] {
  if (page === 1) return [{ x: 50, y: 330, size: 46, text: 'Sample catalogue', bold: true, color: '#fff' }, { x: 50, y: 372, size: 20, text: 'Everything here is made up', color: '#fff' }]
  if (page === PAGE_COUNT) return [{ x: 50, y: 420, size: 20, text: 'Thank you for turning the pages', color: '#fff' }]
  const chapter = chapterOf(page)
  return [
    { x: 50, y: 78, size: 26, text: chapter?.title ?? '', bold: true },
    { x: 530, y: 812, size: 12, text: String(page) },
    ...itemsOf(page).flatMap(item => [
      { x: 160, y: item.y + 18, size: 15, text: item.name, bold: true },
      { x: 160, y: item.y + 38, size: 11, text: 'Made of words you can search for' },
      { x: 160, y: item.y + 62, size: 13, text: printed(item.sku) },
    ]),
  ]
}

/** About right for a sans serif; storage knows the exact widths. */
const widthOf = (text: string, size: number) => text.length * size * 0.52

export const manifest: Manifest = {
  format: 1, revision: 'sample', page_count: PAGE_COUNT, text_block_pages: 20,
  pages: Array.from({ length: PAGE_COUNT }, () => [WIDTH, HEIGHT]),
}

export const outline: OutlineEntry[] = CHAPTERS.map((chapter, index) => ({ title: chapter.title, level: 0, page: 2 + index * PER_CHAPTER }))

export function words(page: number): Word[] {
  return linesOf(page).flatMap((line) => {
    let x = line.x
    return line.text.split(' ').map((text): Word => {
      const width = widthOf(text, line.size)
      const word: Word = [x / WIDTH, (line.y - line.size) / HEIGHT, width / WIDTH, line.size * 1.2 / HEIGHT, text]
      x += width + widthOf(' ', line.size)
      return word
    })
  })
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

export function drawing(page: number): string {
  const cover = page === 1 || page === PAGE_COUNT
  const color = chapterOf(page)?.color ?? '#1a202c'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * 2}" height="${HEIGHT * 2}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Helvetica,Arial,sans-serif">
<rect width="100%" height="100%" fill="${cover ? color : '#fff'}"/>
${cover ? '<circle cx="470" cy="640" r="210" fill="#2b6cb0"/><circle cx="330" cy="730" r="120" fill="#ecc94b"/>' : `<rect y="92" x="50" width="495" height="3" fill="${color}"/>`}
${itemsOf(page).map((item, row) => `<rect x="50" y="${item.y}" width="88" height="76" rx="6" fill="${color}" opacity=".14"/><rect x="${72 + row % 3 * 4}" y="${item.y + 18}" width="${44 - row % 3 * 8}" height="40" rx="${4 + row * 3}" fill="${color}" opacity=".7"/>`).join('')}
${linesOf(page).map(line => `<text x="${line.x}" y="${line.y}" font-size="${line.size}"${line.bold ? ' font-weight="700"' : ''} fill="${line.color ?? '#1a202c'}" textLength="${widthOf(line.text, line.size)}">${escape(line.text)}</text>`).join('')}
</svg>`
}

const everything = Array.from({ length: PAGE_COUNT }, (_, index) => index + 1).flatMap(page => itemsOf(page).map(item => ({ ...item, page })))

export const marks: Mark[] = everything.map(({ page, sku, y }) => {
  const size = 13
  return { page, sku, x: 158 / WIDTH, y: (y + 62 - size) / HEIGHT, w: (widthOf(printed(sku), size) + 4) / WIDTH, h: size * 1.3 / HEIGHT }
})

/** What a shop would answer for some article numbers. */
export function articlesFor(skus: string[]): Record<string, Article> {
  return Object.fromEntries(everything.filter(item => skus.includes(item.sku)).map((item, index) => [item.sku, {
    name: item.name, family: item.family, price: `${(3.2 + index * 4.75).toFixed(2)} €`,
    availability: index % 4 === 3 ? 'In 5 days' : 'In stock', available: index % 4 !== 3,
    url: `#product-${item.sku}`, orderable: true, step: index % 3 === 0 ? 10 : 1,
  }]))
}
