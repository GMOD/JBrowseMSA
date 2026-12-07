import { expect, test } from 'vitest'

import { ellipsize } from './ellipsize.ts'

const measure = (text: string) => text.length * 10

const cut = (text: string, chars: number) =>
  ellipsize(measure, text, chars * 10).text

test('a label that fits is drawn whole', () => {
  expect(ellipsize(measure, 'abcdef', 60)).toEqual({
    text: 'abcdef',
    width: 60,
  })
})

test('a single word keeps its start', () => {
  expect(cut('Zebrafish', 5)).toBe('Zebr…')
  expect(cut('Platypus', 5)).toBe('Plat…')
  expect(cut('Chymotrypsinogen', 12)).toBe('Chymotrypsi…')
})

test('a cut too deep for both ends keeps the start of a segmented name', () => {
  expect(cut('Wuhan-Hu-1', 7)).toBe('Wuhan…')
  expect(cut('SRC_HUMAN', 7)).toBe('SRC_HU…')
})

test('a long segmented name keeps both ends, cut between segments', () => {
  expect(cut('UniProt|P01589|IL2RA_HUMAN', 15)).toBe('UniProt…HUMAN')
  expect(cut('GII.P16-GII.4/US/2016', 13)).toBe('GII.P16…2016')
})

test('a cut already between segments keeps a short last segment', () => {
  expect(cut('GII.P16-GII.4/US/2016', 16)).toBe('GII.P16…US/2016')
})

test('the cut keeps whole words and drops the spaces beside the ellipsis', () => {
  expect(cut('ab cdefg hijkl mn', 12)).toBe('ab cdefg…mn')
})

test('a number keeps none of its digits, and a dotted clade name is no number', () => {
  expect(cut('2000000', 4)).toBe('…')
  expect(cut('1,234,567', 4)).toBe('…')
  expect(cut('-0.0042', 4)).toBe('…')
  expect(cut('2.3.4.4b', 6)).toBe('2.3.4…')
})

test('a label with no room draws nothing', () => {
  expect(ellipsize(measure, 'abcdef', 5)).toEqual({ text: '', width: 0 })
})
