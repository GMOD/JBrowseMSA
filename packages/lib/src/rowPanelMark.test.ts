import { expect, test } from 'vitest'

import { loadJsonSnapshot } from './svgTestUtil.ts'

test('a row panel with no mark, or one no panel draws, draws nothing and is named', () => {
  const model = loadJsonSnapshot({
    data: {
      msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
      treeMetadata: JSON.stringify({ duck: { HA: 'H5' } }),
    },
    rowPanels: [
      { encoding: { x: { field: 'HA' } } },
      { mark: 'pie', width: 30 },
      { mark: 'strip', encoding: { color: { field: 'HA' } }, width: 12 },
    ],
  })
  expect(model.colorRecords.map(r => r.record)).toEqual([
    'rowPanels[2].encoding.color',
  ])
  expect(model.resolvedRowPanels.map(p => [p.id, p.mark])).toEqual([
    ['rowpanel-2', 'strip'],
  ])
  expect(model.rowPanelsWidth).toBe(12)
  expect(model.dataWarnings).toEqual([
    'rowPanels[0]: mark is undefined, and a row panel is one of strip, features, bar, point, text',
    'rowPanels[1]: mark is "pie", and a row panel is one of strip, features, bar, point, text',
  ])
})
