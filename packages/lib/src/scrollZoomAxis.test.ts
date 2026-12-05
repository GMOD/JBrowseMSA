// @vitest-environment jsdom
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import MSAModelF from './model.ts'
import { loadJsonSnapshot } from './svgTestUtil.ts'

const msa = `>a
ACGTACGTAC
>b
ACGTACGTAC`

function makeModel() {
  const model = MSAModelF().create({
    id: 'scroll-zoom-axis-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa },
  })
  model.setWidth(800)
  return model
}

test('the default zoom scales both cell dimensions', () => {
  const model = makeModel()
  const { colWidth, rowHeight } = model
  model.zoomToPos(2, 100, 100)
  expect(model.colWidth).toBe(colWidth * 2)
  expect(model.rowHeight).toBe(rowHeight * 2)
})

test('a horizontal zoom holds the row height', () => {
  const model = makeModel()
  const { colWidth, rowHeight } = model
  model.zoomToPos(2, 100, 100, 'horizontal')
  expect(model.colWidth).toBe(colWidth * 2)
  expect(model.rowHeight).toBe(rowHeight)
})

test('a vertical zoom holds the column width', () => {
  const model = makeModel()
  const { colWidth, rowHeight } = model
  model.zoomToPos(2, 100, 100, 'vertical')
  expect(model.colWidth).toBe(colWidth)
  expect(model.rowHeight).toBe(rowHeight * 2)
})

test('the wheel takes both axes while scroll-zoom is off, and the axis scrollZoom names while on', () => {
  const model = makeModel()
  expect(model.wheelZoomAxis).toBe('both')
  model.setScrollZoom('horizontal')
  expect(model.wheelZoomAxis).toBe('horizontal')
})

test('scroll-zoom off stays out of the snapshot, and an axis travels', () => {
  const model = makeModel()
  expect(getSnapshot(model).scrollZoom).toBeUndefined()
  model.setScrollZoom('vertical')
  expect(getSnapshot(model).scrollZoom).toBe('vertical')
})

test('12.x scrollZoom: true and its scrollZoomAxis lift into one scrollZoom', () => {
  const model = loadJsonSnapshot({
    scrollZoom: true,
    scrollZoomAxis: 'vertical',
  })
  expect(model.scrollZoom).toBe('vertical')
  expect(model.liftedSpellings).toEqual([
    { from: 'scrollZoom: true', to: 'scrollZoom: "vertical"' },
    { from: 'scrollZoomAxis', to: 'scrollZoom' },
  ])
  expect(getSnapshot(model).scrollZoom).toBe('vertical')
  expect(loadJsonSnapshot({ scrollZoom: true }).scrollZoom).toBe('both')
})

test('a both-axis zoom keeps the cell shape when one axis is off the default', () => {
  const model = makeModel()
  model.setRowHeight(8)
  model.zoomToPos(1.1, 100, 100)
  expect(model.colWidth).toBeCloseTo(12 * 1.1)
  expect(model.rowHeight).toBeCloseTo(8 * 1.1)
})

test('a both-axis zoom at the default cell size holds at the detent', () => {
  const model = makeModel()
  model.zoomToPos(1.1, 100, 100)
  expect(model.colWidth).toBe(12)
  expect(model.rowHeight).toBe(16)
})

test('a cell size set outside the wheel releases the gathered detent', () => {
  const model = makeModel()
  model.zoomToPos(1.2, 100, 100)
  model.setColWidth(30)
  model.setRowHeight(40)
  model.resetZoom()
  model.zoomToPos(1.1, 100, 100)
  expect(model.colWidth).toBe(12)
  expect(model.rowHeight).toBe(16)
})
