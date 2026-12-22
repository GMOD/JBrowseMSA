import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { autorun } from 'mobx'
import { expect, test } from 'vitest'

import {
  marksAtPosition,
  markProblems,
  markSpanHeight,
} from './alignmentMarks.ts'
import {
  domainOverlaySource,
  markCoversCells,
  markOverlaySource,
} from './components/msa/renderBoxFeatureCanvasBlock.ts'
import { domainUnderlineHeight } from './constants.ts'
import stateModelFactory from './model.ts'
import { loadJsonSnapshot } from './svgTestUtil.ts'
import { readComputed } from './util.ts'

import type { AlignmentMarkSpec, Feature } from './types.ts'

const row = 'ACDEFGHIKLMNPQRSTVWY'
const msa = `>a\n${row}\n>b\n${row}`

const features: Feature[] = [
  { row: 'a', start: 1, end: 10, name: 'geneA', type: 'gene' },
  { row: 'a', start: 3, end: 3, type: 'modified_base', probability: 90 },
  { row: 'a', start: 5, end: 5, type: 'modified_base', probability: 10 },
  { row: 'b', start: 1, end: 20, name: 'geneB', type: 'gene' },
]

const probability: AlignmentMarkSpec = {
  mark: { type: 'features', height: { band: 1 } },
  filter: [{ field: 'type', oneOf: ['modified_base'] }],
  encoding: {
    color: {
      field: 'probability',
      scale: {
        type: 'linear',
        domainMin: 0,
        domainMax: 100,
        range: ['#0000ff', '#ff0000'],
      },
      legend: { title: 'modification %' },
    },
  },
}

const genes: AlignmentMarkSpec = {
  mark: { type: 'features', height: 3 },
  filter: [{ field: 'type', oneOf: ['gene'] }],
}

function makeModel(marks?: AlignmentMarkSpec[]) {
  const model = stateModelFactory().create({
    type: 'MsaView',
    data: { msa },
    features,
    ...(marks ? { marks } : {}),
  })
  model.setWidth(1000)
  return model
}

const accessionsOf = (bands: { annotation: { start: number } }[] = []) =>
  bands.map(b => b.annotation.start)

test('unset marks draw one mark over every feature, with the overlay maps', () => {
  const model = makeModel()
  const dispose = autorun(() => {
    void model.resolvedMarks
    void model.markBandsByStart
  })
  expect(model.alignmentMarks).toEqual([{ index: 0, position: 'overlap' }])
  const [mark] = model.resolvedMarks
  expect(mark!.bands).toBe(model.domainBands)
  expect(mark!.colors).toBe(model.featureColors)
  expect(model.markedBands).toBe(model.domainBands)
  expect(model.markBandsByStart[0]).toBe(model.domainBandsByStart)
  expect(model.cellsFilledBy).toBe('marks')
  expect(getSnapshot(model).marks).toBeUndefined()
  expect(JSON.stringify(getSnapshot(model))).not.toContain('"marks"')
  dispose()
})

test('an empty list draws no mark, and the residues keep the cells', () => {
  const model = makeModel([])
  expect(model.resolvedMarks).toEqual([])
  expect(model.cellsFilledBy).toBe('residues')
  expect(model.markedBands.size).toBe(0)
  expect(model.legends.map(l => l.id)).toEqual([])
  model.setMousePos(2, 0)
  expect(model.mouseOverDomains).toEqual([])
  expect(getSnapshot(model).marks).toEqual([])
})

test('a filter keeps the features passing every test, read off the feature table', () => {
  const model = makeModel([probability, genes])
  const [calls, spans] = model.resolvedMarks
  expect(accessionsOf(calls!.bands.get('a'))).toEqual([3, 5])
  expect(calls!.bands.has('b')).toBe(false)
  expect(accessionsOf(spans!.bands.get('a'))).toEqual([1])
  expect(accessionsOf(spans!.bands.get('b'))).toEqual([1])

  model.setMarks([
    {
      mark: 'features',
      filter: [
        { field: 'type', oneOf: ['modified_base'] },
        { field: 'probability', gte: 50 },
      ],
    },
  ])
  expect(accessionsOf(model.resolvedMarks[0]!.bands.get('a'))).toEqual([3])

  model.setMarks([
    {
      mark: 'features',
      filter: [
        { field: 'type', equal: 'modified_base' },
        { field: 'probability', lt: 50 },
      ],
    },
  ])
  expect(accessionsOf(model.resolvedMarks[0]!.bands.get('a'))).toEqual([5])
  model.setMarks([
    { mark: 'features', filter: [{ field: 'probability', valid: false }] },
  ])
  expect(accessionsOf(model.resolvedMarks[0]!.bands.get('a'))).toEqual([1])
})

test('a feature passing two marks draws in each, and one passing none in neither', () => {
  const model = makeModel([genes, { mark: 'features' }])
  const [first, second] = model.resolvedMarks
  expect(accessionsOf(first!.bands.get('a'))).toEqual([1])
  expect(accessionsOf(second!.bands.get('a'))).toEqual([1, 3, 5])

  model.setMarks([genes])
  model.setMousePos(2, 0)
  expect(model.mouseOverDomains.map(a => a.start)).toEqual([1])
  model.setMarks([probability])
  model.setMousePos(2, 0)
  expect(model.mouseOverDomains.map(a => a.start)).toEqual([3])
  model.setMousePos(1, 0)
  expect(model.mouseOverDomains).toEqual([])
})

test('the filter dialog and a legend click apply before any mark', () => {
  const model = makeModel([probability, { mark: 'features' }])
  model.setFilter('geneA', false)
  expect(accessionsOf(model.resolvedMarks[1]!.bands.get('a'))).toEqual([3, 5])
})

test('every piled mark in a row packs into one set of lanes', () => {
  const model = makeModel(marksAtPosition([genes, probability], 'pile'))
  const lanes = model.resolvedMarks.flatMap(mark =>
    (mark.bands.get('a') ?? []).map(b => [b.annotation.start, b.lane]),
  )
  expect(lanes).toEqual([
    [1, 0],
    [3, 1],
    [5, 1],
  ])
  expect(model.markedBands.get('a')![0]!.laneCount).toBe(2)
})

test('a piled mark shares lanes only with piled marks, and an overlapping mark beside it draws over the row', () => {
  const model = makeModel([
    { mark: 'features', filter: genes.filter, position: 'pile' },
    { ...probability, position: 'pile' },
    {
      mark: { type: 'features', height: { band: 1 } },
      filter: genes.filter,
    },
  ])
  const [piledGenes, piledCalls, overlapGenes] = model.resolvedMarks
  expect(piledGenes!.bands.get('a')!.map(b => [b.lane, b.laneCount])).toEqual([
    [0, 2],
  ])
  expect(piledCalls!.bands.get('a')!.map(b => [b.lane, b.laneCount])).toEqual([
    [1, 2],
    [1, 2],
  ])
  expect(overlapGenes!.position).toBe('overlap')
  expect(markCoversCells(model, overlapGenes!)).toBe(true)
  expect(markCoversCells(model, piledGenes!)).toBe(false)

  const spanHeight = (mark: (typeof model.resolvedMarks)[number]) =>
    markOverlaySource(model, mark, model.leaves).source.layout.height(2)
  expect(spanHeight(overlapGenes!)).toBe(model.rowHeight)
  expect(spanHeight(piledGenes!)).toBeLessThan(model.rowHeight)
  expect(model.markProblems).toEqual([])
  expect(model.hiddenMarkWarnings).toEqual([
    'marks[2] draws as tall as the row over the sub-rows of marks[0] in 2 rows and hides them; give marks[2] a height or position "pile"',
    'marks[2] draws as tall as the row over the sub-rows of marks[1] in 1 row and hides them; give marks[2] a height or position "pile"',
  ])
})

test('an overlapping mark with a bar height, or drawn before the piled marks, hides no sub-row', () => {
  const piled = { mark: 'features' as const, position: 'pile' as const }
  const over = { mark: 'features' as const, filter: genes.filter }
  expect(
    makeModel([piled, { ...over, mark: { type: 'features', height: 3 } }])
      .hiddenMarkWarnings,
  ).toEqual([])
  expect(makeModel([over, piled]).hiddenMarkWarnings).toEqual([])
  expect(makeModel([piled, over]).hiddenMarkWarnings).toHaveLength(1)
})

test('a record the panel does not draw leaves the count of hidden sub-rows as it is', () => {
  const piled = { mark: 'features' as const, position: 'pile' as const }
  const over = { mark: 'features' as const, filter: genes.filter }
  const undrawn = { mark: 'other' } as never
  const rows = (notes: string[]) => notes.map(n => /in (\d+) row/.exec(n)?.[1])
  const without = rows(makeModel([piled, over]).hiddenMarkWarnings)
  expect(without).toHaveLength(1)
  expect(rows(makeModel([undrawn, piled, over]).hiddenMarkWarnings)).toEqual(
    without,
  )
})

test('a vertical zoom counts no rows again for the warnings', () => {
  const model = makeModel([{ mark: 'features' }])
  let runs = 0
  const dispose = autorun(() => {
    readComputed(model.dataWarnings)
    runs++
  })
  model.setRowHeight(30)
  model.setRowHeight(31)
  expect(runs).toBe(1)
  dispose()
})

test('a position other than overlap or pile is reported and the mark draws over the row', () => {
  const marks: unknown[] = [
    { mark: 'features', position: 'strandpile' },
    { mark: { type: 'features', height: 3 }, position: 'pile' },
  ]
  expect(
    markProblems(marks).map(p => [p.rule, `${p.record}.${p.slot}`]),
  ).toEqual([['mark-position', 'marks[0].position']])
})

test('a piled mark keeps its height for overlap, so the sub-row toggle and 11.x subFeatureRows beside a height raise nothing', () => {
  const model = makeModel([{ mark: { type: 'features', height: 3 } }])
  model.setMarks(marksAtPosition(model.marks, 'pile'))
  expect(model.alignmentMarks).toEqual([
    { index: 0, position: 'pile', height: 3 },
  ])
  expect(model.markProblems).toEqual([])
  model.setMarks(marksAtPosition(model.marks, 'overlap'))
  expect(model.marks).toEqual([{ mark: { type: 'features', height: 3 } }])

  const lifted = loadJsonSnapshot({
    data: { msa },
    features,
    subFeatureRows: true,
    marks: [{ kind: 'features', height: 4 }],
  })
  expect(lifted.marks).toEqual([
    { mark: { type: 'features', height: 4 }, position: 'pile' },
  ])
  expect(lifted.markProblems).toEqual([])
})

test('reset keeps the sub-row layout as the one piled mark, as 11.x kept subFeatureRows', () => {
  const model = makeModel([
    { mark: 'features', filter: genes.filter, position: 'pile' },
  ])
  model.reset()
  expect(model.marks).toEqual([{ mark: 'features', position: 'pile' }])
  const unpiled = makeModel([{ mark: 'features', filter: genes.filter }])
  unpiled.reset()
  expect(unpiled.marks).toBeUndefined()
})

test('a mark resolves its own fill and text, else the top-level encoding', () => {
  const model = makeModel([probability, { mark: 'features' }])
  model.setEncoding({ text: { field: 'name' } })
  const [calls, all] = model.resolvedMarks
  const call = calls!.bands.get('a')![0]!.annotation
  expect(calls!.colors.get(call)!.fill).toBe('#e60019')
  expect(all!.colors).toStrictEqual(model.featureColors)
  expect(calls!.labels).toStrictEqual(model.featureLabels)

  model.setMarks([
    {
      mark: 'features',
      encoding: { color: { value: '#123456' }, text: { field: 'type' } },
    },
  ])
  const [own] = model.resolvedMarks
  const exon = own!.bands.get('b')![0]!.annotation
  expect(own!.colors.get(exon)!.fill).toBe('#123456')
  expect(own!.labels!.get(exon)).toBe('gene')
})

test('a feature color wins over the mark scale', () => {
  const model = makeModel([probability])
  model.setFeatures([
    {
      row: 'a',
      start: 3,
      end: 3,
      type: 'modified_base',
      probability: 90,
      color: '#00ff00',
    },
  ])
  const [calls] = model.resolvedMarks
  const call = calls!.bands.get('a')![0]!.annotation
  expect(calls!.colors.get(call)!.fill).toBe('#00ff00')
})

test("a mark's scale lists a legend while drawn and merges with a panel declaring it", () => {
  const model = makeModel([probability, genes])
  expect(model.legends.map(l => l.title)).toEqual(['modification %', 'Domains'])
  // the gene mark names no fill, so the domain key lists the genes it draws
  // and leaves out the calls the other mark colors
  expect(model.legends[1]!.items.map(i => i.label)).toEqual(['geneA', 'geneB'])
  expect(model.colorRecords.map(r => r.record)).toEqual([
    'marks[0].encoding.color',
  ])

  model.setRowPanels([
    {
      mark: 'features',
      coordinates: 'alignment',
      encoding: { color: probability.encoding!.color },
    },
  ])
  expect(model.legends.filter(l => l.title === 'modification %')).toHaveLength(
    1,
  )

  model.setShowDomains(false)
  expect(model.legends.map(l => l.title)).toEqual(['modification %'])
})

test("a mark's color object reports its problems under its record", () => {
  const model = makeModel([
    {
      mark: 'features',
      encoding: {
        color: {
          field: 'probability',
          scale: { type: 'linear', domainMin: 100, domainMax: 0 },
        },
      },
    },
  ])
  expect(model.scaleProblems.map(p => `${p.record}.${p.slot}`)).toEqual([
    'marks[0].encoding.color.scale.domainMax',
  ])
})

test('a record the viewer cannot draw as written is reported and drawn without the member', () => {
  const marks: unknown[] = [
    { mark: 'point' },
    { mark: { type: 'features', height: { band: 1.5 } } },
    { mark: { type: 'features', height: 0 } },
    {
      mark: 'features',
      filter: [
        { oneOf: ['exon'] },
        { field: 'type', oneOf: ['exon'] },
        { field: 'type', equal: 'exon', oneOf: ['exon', 'gene'] },
      ],
    },
  ]
  expect(
    markProblems(marks).map(p => [p.rule, `${p.record}.${p.slot}`]),
  ).toEqual([
    ['mark-type', 'marks[0].mark'],
    ['mark-height', 'marks[1].mark.height.band'],
    ['mark-height', 'marks[2].mark.height'],
    ['mark-filter', 'marks[3].filter[0]'],
    ['mark-filter', 'marks[3].filter[2]'],
  ])
  const model = makeModel()
  model.setMarks([
    { mark: { type: 'features', height: { band: 1.5 } } },
    { mark: { type: 'features', height: -2 } },
    {
      mark: 'features',
      filter: [
        { field: '', oneOf: ['x'] },
        { field: 'type', oneOf: ['exon'] },
      ],
    },
  ])
  expect(model.markProblems).toHaveLength(3)
  expect(model.alignmentMarks).toEqual([
    { index: 0, position: 'overlap' },
    { index: 1, position: 'overlap' },
    {
      index: 2,
      position: 'overlap',
      filter: [{ field: 'type', oneOf: ['exon'] }],
    },
  ])
})

test('height takes pixels or a band of the row, drawn as written at every zoom', () => {
  expect(markSpanHeight(3, { rowHeight: 15, underline: false })).toEqual({
    h: 3,
    bar: true,
  })
  expect(
    markSpanHeight({ band: 1 }, { rowHeight: 15, underline: true }),
  ).toEqual({ h: 15, bar: false })
  expect(
    markSpanHeight({ band: 0.4 }, { rowHeight: 10, underline: false }),
  ).toEqual({ h: 4, bar: true })
  expect(markSpanHeight(40, { rowHeight: 15, underline: true })).toEqual({
    h: 15,
    bar: false,
  })
})

test('an unset height follows the cell fill and the letters', () => {
  const model = makeModel([{ mark: 'features' }])
  const layoutOf = () => {
    const leaf = model.leaves[0]!
    const { source, bar } = markOverlaySource(model, model.resolvedMarks[0]!, [
      leaf,
    ])
    return { h: source.layout.height(1), bar }
  }
  expect(model.cellsFilledBy).toBe('marks')
  expect(layoutOf()).toEqual({ h: model.rowHeight, bar: false })

  model.setCellsFilledBy('residues')
  expect(model.showMsaLetters).toBe(true)
  expect(layoutOf()).toEqual({ h: domainUnderlineHeight, bar: true })

  model.setCellsFilledBy('none')
  expect(layoutOf()).toEqual({ h: domainUnderlineHeight, bar: true })

  model.setRowHeight(3)
  model.setColWidth(2)
  expect(model.showMsaLetters).toBe(false)
  expect(layoutOf()).toEqual({ h: model.rowHeight, bar: false })
})

test('the domain fill needs some mark to draw a feature', () => {
  const model = makeModel([
    { mark: 'features', filter: [{ field: 'type', oneOf: ['repeat'] }] },
  ])
  expect(model.cellsFilledBy).toBe('residues')
  model.setMarks([genes])
  expect(model.cellsFilledBy).toBe('marks')
})

test('a row-table change or a re-sort leaves the marks as they are', () => {
  const model = makeModel([probability, genes])
  model.setLabels({ encoding: { color: { field: 'order' } } })
  const drawn: unknown[] = []
  const dispose = autorun(() => {
    drawn.push(model.resolvedMarks)
  })
  model.setRowData({ a: { order: '2' }, b: { order: '1' } })
  model.setRows({ sort: [{ field: 'order' }] })
  expect(model.rowNames).toEqual(['b', 'a'])
  dispose()
  expect(drawn).toHaveLength(1)
})

test('domainOverlaySource is the first mark, and no rows with no mark', () => {
  const model = makeModel()
  expect(domainOverlaySource(model, model.leaves).rows).toHaveLength(2)
  model.setMarks([genes])
  expect(
    domainOverlaySource(model, model.leaves).rows.map(r => r.bands.length),
  ).toEqual([1, 1])
  model.setMarks([])
  expect(domainOverlaySource(model, model.leaves).rows).toEqual([])
})
