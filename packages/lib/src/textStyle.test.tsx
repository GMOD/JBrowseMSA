// @vitest-environment jsdom
//
// The text style: the family and base size the labels, headings and ticks take
// under `text`, seeded from a host's `defaults.text` or set by `setText`, and
// kept out of the snapshot.
import React from 'react'

import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { afterEach, beforeAll, expect, test } from 'vitest'

import AnnotationLegend from './components/msa/AnnotationLegend.tsx'
import { headerAxisHeight } from './components/rowpanels/headerLayout.ts'
import { labelFitFontSize, rowPanelHeaderHeight } from './constants.ts'
import { CHAR_WIDTH_RATIO } from './measureTextCanvas.ts'
import MSAModelF from './model.ts'
import { renderToStaticMarkup } from './renderToStaticMarkup.ts'
import { renderToSvg } from './renderToSvg.tsx'
import { createTestModel, installSvgTestEnv } from './svgTestUtil.ts'

import type { MsaViewModel } from './model.ts'
import type { RowPanelSpec } from './types.ts'

beforeAll(() => {
  installSvgTestEnv()
})

const msa = '>duck\nACDEFG\n>chicken\nACDEFG\n>goose\nACDEFG\n'
const tree = '((duck:0.1,chicken:0.1):0.2,goose:0.3);'
const rowData = {
  duck: { clade: '2.3.4.4b', size: '4', host: 'wild' },
  chicken: { clade: '2.3.2.1a', size: '2', host: 'poultry' },
  goose: { clade: 'a much longer clade', size: '1', host: 'wild' },
}
const widest = 'a much longer clade'.length

const textPanel: RowPanelSpec = {
  mark: 'text',
  encoding: { text: { field: 'clade' } },
  width: 'fit',
}
const barPanel: RowPanelSpec = {
  mark: 'bar',
  encoding: { x: { field: 'size' }, color: { field: 'host' } },
  name: 'Size',
}

function viewWith(rowPanels: RowPanelSpec[]) {
  return createTestModel({
    id: 'text-style-test',
    data: { msa, tree, treeMetadata: JSON.stringify(rowData) },
    rowPanels,
    clades: [
      { mrca: ['duck', 'chicken'], tips: 2, mark: 'bracket', label: 'Ducks' },
    ],
  })
}

const exportOf = (
  model: MsaViewModel,
  text?: { family?: string; size?: number },
) =>
  renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeTracks: true,
    text,
  })

const fontSizesOf = (svg: string, text: string) =>
  [...svg.matchAll(/<text[^>]*font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)]
    .filter(m => m[2] === text)
    .map(m => Number(m[1]))

test('a host default text style seeds the view and stays out of the snapshot', () => {
  const Hosted = MSAModelF({
    defaults: { text: { family: 'Inter', size: 15 } },
  })
  const model = Hosted.create({ type: 'MsaView', data: { msa } })
  expect(model.text).toEqual({ family: 'Inter', size: 15 })
  expect(model.fontFamily).toBe('Inter')
  expect(model.fontFace.family).toBe('Inter')
  expect(model.textSize('small', 99)).toBe(12)
  expect(model.textSize('base', 99)).toBe(15)
  expect(model.textSize('large', 99)).toBe(18)
  expect(getSnapshot(model)).not.toHaveProperty('text')
})

test('without a text style each size is its own and the family sans-serif', () => {
  const model = viewWith([])
  expect(model.text).toBeUndefined()
  expect(model.fontFamily).toBeUndefined()
  expect(model.fontFace.family).toBe('sans-serif')
  expect(model.textSize('small', 7)).toBe(7)
})

test('setText leaves the snapshot as it was', () => {
  const model = viewWith([barPanel])
  const before = getSnapshot(model)
  model.setText({ family: 'Georgia', size: 20 })
  expect(getSnapshot(model)).toEqual(before)
  expect(getSnapshot(model)).not.toHaveProperty('text')
})

test('a text panel of width fit takes its widest text at the size it draws, plus its padding', () => {
  const model = viewWith([textPanel])
  const fitAt = (size: number) =>
    Math.ceil(widest * size * CHAR_WIDTH_RATIO) + 4
  expect(model.rowPanelsWidth).toBe(fitAt(labelFitFontSize))
  expect(model.resolvedRowPanels[0]!.width).toBe(fitAt(labelFitFontSize))

  model.setText({ size: 11 })
  expect(model.rowPanelsWidth).toBe(fitAt(11))
  expect(model.resolvedRowPanels[0]!.width).toBe(fitAt(11))

  model.setText({ size: 20 })
  expect(model.rowPanelsWidth).toBe(fitAt(model.rowHeight))
})

test('the header band takes the height of its headers under a text size', () => {
  const model = viewWith([barPanel])
  expect(model.rowPanelsHeaderHeight).toBe(rowPanelHeaderHeight)
  model.setText({ size: 10 })
  expect(model.rowPanelsHeaderHeight).toBe(Math.ceil(14 + headerAxisHeight))
})

test('the clade gutter measures its labels at the size they draw', () => {
  const model = viewWith([])
  const gutter = model.cladeGutterWidth
  model.setText({ size: 30 })
  expect(model.cladeGutterWidth).toBeGreaterThan(gutter)
})

test('an export under a text style draws its family and role sizes', async () => {
  const model = viewWith([
    {
      ...textPanel,
      encoding: { ...textPanel.encoding, color: { field: 'clade' } },
    },
    barPanel,
  ])
  model.toggleTrack('position-ruler')
  model.setText({ family: 'Inter', size: 15 })
  const svg = await exportOf(model)
  expect(svg).toMatch(/<svg[^>]*font-family="Inter"/)
  expect(fontSizesOf(svg, 'Size')).toEqual([15])
  expect(fontSizesOf(svg, 'Ducks')).toEqual([12])
  expect(fontSizesOf(svg, 'host')).toEqual([15])
  expect(fontSizesOf(svg, 'wild')).toEqual([12])
  expect(fontSizesOf(svg, '0.2')).toEqual([12])
  expect(svg).toContain('font-family="Inter" font-size="12px"')
  expect(svg).not.toContain('sans-serif')
})

test('an export given its own text style leaves the view as it was', async () => {
  const model = viewWith([textPanel, barPanel])
  const width = model.rowPanelsWidth
  const band = model.rowPanelsHeaderHeight
  const plain = await exportOf(model)
  const styled = await exportOf(model, { family: 'Inter', size: 15 })

  expect(styled).toMatch(/<svg[^>]*font-family="Inter"/)
  expect(fontSizesOf(styled, 'Size')).toEqual([15])
  expect(model.text).toBeUndefined()
  expect(model.fontFace.family).toBe('sans-serif')
  expect(model.rowPanelsWidth).toBe(width)
  expect(model.rowPanelsHeaderHeight).toBe(band)
  expect(await exportOf(model)).toBe(plain)
  expect(plain).not.toContain('Inter')
})

test('an export with no text style of its own takes the view’s', async () => {
  const model = viewWith([barPanel])
  model.setText({ family: 'Inter', size: 15 })
  const svg = await exportOf(model)
  expect(svg).toMatch(/<svg[^>]*font-family="Inter"/)
  expect(model.text).toEqual({ family: 'Inter', size: 15 })
})

test('the legend on screen sets its items small and its titles at the base', () => {
  const model = viewWith([
    {
      ...textPanel,
      encoding: { ...textPanel.encoding, color: { field: 'clade' } },
    },
    barPanel,
  ])
  const plain = renderToStaticMarkup(<AnnotationLegend model={model} />)
  expect(plain).toContain('data-testid="annotation-legend"')
  expect(plain).not.toContain('font-family')
  expect(plain).toMatch(/font-size: 10px[^>]*>wild</)

  model.setText({ family: 'Inter', size: 15 })
  const styled = renderToStaticMarkup(<AnnotationLegend model={model} />)
  expect(styled).toMatch(/font-size: 12px;[^>]*font-family: Inter[^>]*>wild</)
  expect(styled).toMatch(/font-size: 15px;[^>]*font-family: Inter[^>]*>host</)
})

class FakeFonts extends EventTarget {
  loaded: string[] = []
  load(font: string) {
    this.loaded.push(font)
    return Promise.resolve([])
  }
}

afterEach(() => {
  Reflect.deleteProperty(document, 'fonts')
})

test('a finished webfont load under a family counts in fontFace', async () => {
  const fonts = new FakeFonts()
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true })
  const model = viewWith([])
  fonts.dispatchEvent(new Event('loadingdone'))
  expect(model.fontFace.loads).toBe(0)

  model.setText({ family: 'Inter' })
  expect(fonts.loaded).toEqual(['16px Inter'])
  await Promise.resolve()
  expect(model.fontFace.loads).toBe(1)
  fonts.dispatchEvent(new Event('loadingdone'))
  expect(model.fontFace.loads).toBe(2)
  expect(model.fontFace.family).toBe('Inter')
})
