import type { Rect, Word } from './types'

export interface Hit { page: number, rects: Rect[], before: string, match: string, after: string }

/** Lower case, no accents, no separators: "088 345-00" and "08834500" are equal. */
export function normalize(text: string): string {
  return text.normalize('NFKD').toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, '')
}

/**
 * Finds a query on one page. Words are compared without the spaces between
 * them, because catalogues print article numbers in groups ("088 345 00").
 */
export function findOnPage(page: number, words: Word[], query: string): Hit[] {
  const wanted = normalize(query)
  if (wanted.length < 2) return []

  let joined = ''
  const starts: number[] = []
  for (const word of words) {
    starts.push(joined.length)
    joined += normalize(word[4])
  }
  // A query of several words starts where a word starts, or "in der" would be
  // found inside "Kinder".
  const atWordStart = /\s/.test(query.trim())
  const startSet = new Set(starts)

  const hits: Hit[] = []
  let at = joined.indexOf(wanted)
  while (at !== -1 && hits.length < 200) {
    if (!atWordStart || startSet.has(at)) {
      const first = wordAt(starts, at)
      const last = wordAt(starts, at + wanted.length - 1)
      const text = (from: number, to: number) => words.slice(Math.max(0, from), to).map(word => word[4]).join(' ')
      hits.push({
        page,
        rects: lines(words.slice(first, last + 1)),
        before: text(first - 6, first),
        match: text(first, last + 1),
        after: text(last + 1, last + 9),
      })
    }
    at = joined.indexOf(wanted, at + wanted.length)
  }
  return hits
}

/** Index of the word that covers position `at` of the joined text. */
function wordAt(starts: number[], at: number): number {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if ((starts[middle] as number) <= at) low = middle
    else high = middle - 1
  }
  return low
}

/** One rectangle per printed line. */
function lines(words: Word[]): Rect[] {
  const rects: Rect[] = []
  for (const [x, y, w, h] of words) {
    const last = rects[rects.length - 1]
    if (last && Math.abs(last.y + last.h / 2 - (y + h / 2)) < h / 2 && x >= last.x) {
      const right = Math.max(last.x + last.w, x + w)
      const bottom = Math.max(last.y + last.h, y + h)
      last.y = Math.min(last.y, y)
      last.w = right - last.x
      last.h = bottom - last.y
    } else {
      rects.push({ x, y, w, h })
    }
  }
  return rects
}
