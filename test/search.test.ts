import { describe, expect, it } from 'vitest'
import { findOnPage, normalize } from '../src/search'
import type { Word } from '../src/types'

/** Words of a line, each 0.1 wide, on line `row`. */
const line = (text: string, row = 0): Word[] => text.split(' ').map((word, index) => [index * 0.1, row * 0.05, 0.09, 0.02, word])

describe('normalize', () => {
  it('drops case, accents and separators', () => {
    expect(normalize('088 345-00')).toBe('08834500')
    expect(normalize('Größe É')).toBe('grossee')
  })
})

describe('findOnPage', () => {
  it('finds an article number printed in groups', () => {
    const [hit] = findOnPage(7, line('1-fach weiß 088 345 00 Stück'), '08834500')
    expect(hit).toMatchObject({ page: 7, match: '088 345 00', before: '1-fach weiß', after: 'Stück' })
    expect(hit?.rects).toHaveLength(1)
    expect(hit?.rects[0]?.x).toBeCloseTo(0.2)
    expect(hit?.rects[0]?.w).toBeCloseTo(0.29)
  })

  it('finds a part of a word, and several hits', () => {
    expect(findOnPage(1, line('Steckdose Dose Dosen'), 'dose')).toHaveLength(3)
  })

  it('lets a query of several words start only where a word starts', () => {
    expect(findOnPage(1, line('Kinder und in der Wand'), 'in der')).toHaveLength(1)
  })

  it('marks every printed line of a hit', () => {
    const [hit] = findOnPage(1, [...line('rote'), ...line('Lampe', 1)], 'rote lampe')
    expect(hit?.rects).toHaveLength(2)
  })

  it('ignores a query without content', () => {
    expect(findOnPage(1, line('a b'), ' - ')).toEqual([])
    expect(findOnPage(1, [], 'lampe')).toEqual([])
  })
})
