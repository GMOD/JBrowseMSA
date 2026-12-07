import { expect, test } from 'vitest'

import { ellipsize } from './ellipsize.ts'
import { labelIndex, readsAsAnother, sharedPrefix } from './labelIndex.ts'

const measure = (text: string) => text.length * 10

test('a label shares its start with the label sharing the most', () => {
  const index = labelIndex(['SRC_HUMAN', 'SRC_MOUSE', 'FGR_HUMAN', 'SRC_HUMAN'])
  expect(sharedPrefix(index, 'SRC_HUMAN')).toBe(4)
  expect(sharedPrefix(index, 'FGR_HUMAN')).toBe(0)
})

test('a cut reads as another label when one starts and ends like it', () => {
  const index = labelIndex(['SRC_HUMAN', 'SRC_MOUSE', 'FGR_HUMAN'])
  expect(readsAsAnother(index, 'SRC_HUMAN', 'SRC_', '')).toBe(true)
  expect(readsAsAnother(index, 'SRC_HUMAN', 'SRC_H', '')).toBe(false)
  expect(readsAsAnother(index, 'SRC_HUMAN', '', 'HUMAN')).toBe(true)
  expect(readsAsAnother(index, 'SRC_HUMAN', 'S', 'HUMAN')).toBe(false)
})

const rsv = [
  'RSV-A/BID-V8320/2002|A|2002',
  'RSV-A/BID-V7345/2002|A|2002',
  'RSV-A/BID-V7358/2002|A|2002',
  'RSV-A/BID-V8359/2003|A|2003',
  'RSV-A/BID-V8543/2003|A|2003',
]

test('names sharing both ends are cut where they differ, so no two read alike', () => {
  const index = labelIndex(rsv)
  for (const chars of [9, 12, 16]) {
    const cuts = rsv.map(
      label => ellipsize(measure, label, chars * 10, index).text,
    )
    expect(new Set(cuts).size).toBe(rsv.length)
    for (const cut of cuts) {
      expect(cut.length).toBeLessThanOrEqual(chars)
    }
  }
  expect(ellipsize(measure, rsv[0]!, 90, index).text).toBe('…V8320…')
  expect(ellipsize(measure, rsv[0]!, 120, index).text).toBe('…V8320/2002…')
  expect(ellipsize(measure, rsv[0]!, 110, index).text).toBe('…V8320…')
})

test('a start kept to tell a label apart ends at a separator, not a stray letter', () => {
  const labels = ['OK649659|A|1995', 'OK649663|A|1995', 'OK649670|A|1995']
  const index = labelIndex(labels)
  expect(ellipsize(measure, labels[0]!, 110, index).text).toBe('OK649659…')
})

test('a cut that already tells a label apart is left as it is', () => {
  const labels = ['GII.P16-GII.4/CN/2016', 'GII.P16-GII.4/HK/2016']
  const index = labelIndex(labels)
  expect(ellipsize(measure, labels[0]!, 130, index).text).toBe(
    ellipsize(measure, labels[0]!, 130).text,
  )
})

test('indexing 230,000 labels and checking a cut stay quick', () => {
  const labels = Array.from(
    { length: 230_000 },
    (_, i) =>
      `hCoV-19/England/MILK-${(i * 7919) % 1_000_003}/2021|EPI_ISL_${i}`,
  )
  const start = performance.now()
  const index = labelIndex(labels)
  for (const label of labels.slice(0, 200)) {
    ellipsize(measure, label, 160, index)
  }
  expect(performance.now() - start).toBeLessThan(1000)
})
