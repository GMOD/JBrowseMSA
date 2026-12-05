import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import { expandSpec } from './expandSpec.ts'
import { featureField } from './featureFields.ts'
import { residuesFilledBy } from './residues.ts'
import { colorProblems } from './scaleProblems.ts'
import { loadJsonSnapshot } from './svgTestUtil.ts'

import type { ColorChannel } from './scales.ts'

const msa = '>a\nACGTACGT\n>b\nACGAACGT\n'
const gff = [
  'a\tx\texon\t1\t2\t.\t+\t.\tName=e1',
  'a\tx\tgene\t1\t4\t.\t+\t.\tName=g1',
  'a\tx\tBinding_site\t3\t3\t.\t+\t.\tName=s1',
].join('\n')

test('a mark or features panel filter that is no list is named, and the record draws every feature', () => {
  const filter = { field: 'type', equal: 'exon' }
  const model = loadJsonSnapshot({
    data: { msa, gff },
    marks: [{ mark: 'features', filter }],
    rowPanels: [{ mark: 'features', coordinates: 'alignment', filter }],
  })
  expect(model.markFeatures[0]).toHaveLength(3)
  expect(model.markProblems.map(p => `${p.record}.${p.slot}`)).toEqual([
    'marks[0].filter',
  ])
  expect(model.dataWarnings).toContain(
    'rowPanels[0].filter is a list of field predicates, and {"field":"type","equal":"exon"} is not one, so the panel draws every feature',
  )
})

test('handing the cells to the marks or back keeps a letters channel written beside the cells', () => {
  const residues = {
    encoding: {
      fill: { field: 'letter' as const, scale: { scheme: 'clustal' } },
      color: { scale: { scheme: 'lesk' } },
    },
  }
  expect(residuesFilledBy(residues, 'marks')).toEqual({
    encoding: {
      color: { scale: { scheme: 'lesk' } },
      fill: { scale: { scheme: 'clustal' } },
    },
  })
  expect(residuesFilledBy(residues, 'none')).toEqual({
    encoding: { color: { scale: { scheme: 'clustal' } } },
  })
})

test('a residue scheme no table has is named, and draws the default', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    residues: {
      encoding: { fill: { field: 'letter', scale: { scheme: 'clustalx' } } },
    },
  })
  expect(model.dataWarnings).toEqual([
    expect.stringMatching(
      /^residues\.encoding\.fill\.scale: scheme "clustalx" is none of .*, so it draws maeditor$/,
    ),
  ])
})

const fieldWithConstant: ColorChannel = {
  field: 'species',
  value: 'red',
  name: 'x',
}

test('a value or a legend name beside a field is named, as the host names it', () => {
  expect(colorProblems(fieldWithConstant).map(p => p.rule)).toEqual([
    'value-beside-field',
    'name-beside-field',
  ])
  expect(colorProblems({ value: 'red', name: 'x' })).toEqual([])
})

test('a column track names a color field, which its own values stand in for', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    columnTracks: [
      {
        id: 't',
        name: 't',
        mark: 'bar',
        values: [1, 2],
        encoding: { color: { field: 'v' } },
      },
    ],
  })
  expect(model.dataWarnings).toEqual([
    "columnTracks[0]: encoding.color.field is not read here: a column track's color reads the track's own values",
  ])
})

test('residues, encoding, facet and legend of the wrong type are named and read as the default', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    residues: 'clustal',
    encoding: 'type',
    facet: 42,
    legend: { show: 'no' },
  })
  expect(model.dataWarnings).toEqual(
    expect.arrayContaining([
      'residues is "clustal", and residues is an object, so the viewer reads the default',
      'encoding is "type", and encoding is an object, so the viewer reads the default',
      'facet is 42, and facet is an object, so the viewer reads the default',
      'legend: show is "no", and show is true or false, so the viewer reads the default',
    ]),
  )
})

test('setRowSort keeps the members of rows the viewer reads, and no stray text', () => {
  const model = loadJsonSnapshot({ data: { msa }, rows: 'abc' })
  model.setRowSort(['a'])
  expect(getSnapshot(model).rows).toEqual({ sort: ['a'] })
})

test('an 11.x overviewHeight at the default writes nothing', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    showTreeOverview: true,
    overviewHeight: 120,
  })
  expect(getSnapshot(model).overview).toEqual({ show: true })
})

test('a 12.x predicate range lifts into gte and lte, and R null members leave oneOf', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    rows: {
      filter: [
        { field: 'year', range: [2010, null], gte: 2012 },
        { field: 'host', oneOf: ['duck', null] },
      ],
    },
    marks: [
      {
        mark: 'features',
        height: 3,
        filter: [{ field: 'score', range: ['1', 5] }],
      },
    ],
  })
  const stored = getSnapshot(model)
  expect(stored.rows?.filter).toEqual([
    { field: 'year', gte: 2012 },
    { field: 'host', oneOf: ['duck'] },
  ])
  expect(stored.marks).toEqual([
    {
      mark: { type: 'features', height: 3 },
      filter: [{ field: 'score', gte: 1, lte: 5 }],
    },
  ])
  expect(model.liftedSpellings).toEqual([
    { from: 'rows.filter[0].range', to: 'rows.filter[0].gte: 2012' },
    {
      from: 'rows.filter[1].oneOf: ["duck",null]',
      to: 'rows.filter[1].oneOf: ["duck"]',
    },
    {
      from: 'marks[0].filter[0].range',
      to: 'marks[0].filter[0].gte: 1, marks[0].filter[0].lte: 5',
    },
    { from: 'marks[0].height', to: 'marks[0].mark.height' },
  ])
  expect(model.dataWarnings).toEqual([
    'rows.filter keeps none of the 2 rows, so every row is shown',
  ])
})

test('a mark writing height beside a mark definition that holds one is named', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    marks: [{ mark: { type: 'features', height: 2 }, height: 5 }],
  })
  expect(model.alignmentMarks).toEqual([
    { index: 0, position: 'overlap', height: 2 },
  ])
  expect(model.markProblems.map(p => p.message)).toEqual([
    'height is the 12.x spelling of mark.height, which the viewer reads in its place',
  ])
})

test("a snapshot column track's bare color lifts and is listed, and a spec refuses it beside encoding.color", () => {
  const model = loadJsonSnapshot({
    data: { msa },
    columnTracks: [
      { id: 't', name: 't', mark: 'bar', values: [1, 2], color: 'red' },
    ],
  })
  expect(getSnapshot(model).columnTracks?.[0]?.encoding).toEqual({
    color: { value: 'red' },
  })
  expect(model.liftedSpellings).toEqual([
    {
      from: 'columnTracks[0].color',
      to: 'columnTracks[0].encoding.color.value',
    },
  ])
  expect(
    expandSpec({ columnTracks: [{ name: 't', values: [1], color: 'red' }] }),
  ).toEqual({
    columnTracks: [
      {
        id: 't',
        name: 't',
        mark: 'bar',
        values: [1],
        encoding: { color: { value: 'red' } },
      },
    ],
  })
  expect(() =>
    expandSpec({
      columnTracks: [
        {
          name: 't',
          values: [1],
          color: 'red',
          encoding: { color: { value: 'blue' } },
        },
      ],
    }),
  ).toThrow('column track "t" writes color and encoding.color')
})

test('highlightColumns is no property of the view, and is named', () => {
  const model = loadJsonSnapshot({ data: { msa }, highlightColumns: [1] })
  expect(model.dataWarnings).toEqual([
    'highlightColumns is no property of the view, so nothing reads it',
  ])
})

test('kind is a feature field, site or domain by its type, which a mark filters and colors by', () => {
  const model = loadJsonSnapshot({
    data: { msa, gff },
    marks: [{ mark: 'features', filter: [{ field: 'kind', equal: 'site' }] }],
  })
  expect(model.markFeatures[0]?.map(a => featureField(a, 'Name'))).toEqual([
    's1',
  ])
  expect(
    model.annotations.map(a => [
      featureField(a, 'Name'),
      featureField(a, 'kind'),
    ]),
  ).toEqual([
    ['e1', 'domain'],
    ['g1', 'domain'],
    ['s1', 'site'],
  ])
})

test('a range open at both ends lifts to valid: true, and one beside a bound of the wrong type stays to be named', () => {
  const model = loadJsonSnapshot({
    data: { msa },
    rows: {
      filter: [
        { field: 'year', range: [null, null] },
        { field: 'n', range: [5, 10], gte: '7' },
      ],
    },
  })
  expect(getSnapshot(model).rows?.filter).toEqual([
    { field: 'year', valid: true },
    { field: 'n', range: [5, 10], gte: '7' },
  ])
  expect(model.liftedSpellings).toEqual([
    { from: 'rows.filter[0].range', to: 'rows.filter[0].valid: true' },
  ])
  expect(model.dataWarnings).toContain(
    'rows.filter[1] is left out: gte is a number, and "7" is not',
  )
})

test('scrollZoomAxis is listed only where a scrollZoom: true reads it, and named otherwise', () => {
  const off = loadJsonSnapshot({ scrollZoomAxis: 'vertical' })
  expect(off.scrollZoom).toBe(false)
  expect(off.liftedSpellings).toEqual([])
  expect(off.dataWarnings).toEqual([
    'scrollZoomAxis is the 12.x axis of a scrollZoom that is off, so nothing reads it',
  ])
  const beside = loadJsonSnapshot({
    scrollZoom: 'horizontal',
    scrollZoomAxis: 'vertical',
  })
  expect(beside.scrollZoom).toBe('horizontal')
  expect(beside.liftedSpellings).toEqual([])
  expect(beside.dataWarnings).toEqual([
    'scrollZoomAxis is the 12.x spelling of scrollZoom, which the viewer reads in its place',
  ])
})

test("an 11.x mark's height is listed, and a track color beside an 11.x encoding.fill is not", () => {
  const model = loadJsonSnapshot({
    data: { msa },
    marks: [{ kind: 'features', height: 2 }],
    columnTracks: [
      {
        id: 't',
        name: 't',
        mark: 'bar',
        values: [1],
        color: 'red',
        encoding: { fill: { value: 'blue' } },
      },
    ],
  })
  expect(model.liftedSpellings).toEqual([
    { from: 'marks[0].height', to: 'marks[0].mark.height' },
  ])
  const legacyTrack = {
    name: 't',
    values: [1],
    color: 'red',
    encoding: { fill: { value: 'blue' }, y: {} },
  }
  expect(() => expandSpec({ columnTracks: [legacyTrack] })).toThrow(
    'column track "t" writes color and encoding.color',
  )
})

test('a feature writing its own kind keeps it, and one writing none derives it', () => {
  const model = loadJsonSnapshot({
    data: {
      msa,
      gff: 'a\tx\texon\t1\t2\t.\t+\t.\tName=e1;kind=core\na\tx\tBinding_site\t3\t3\t.\t+\t.\tName=s1',
    },
    marks: [{ mark: 'features', filter: [{ field: 'kind', equal: 'core' }] }],
  })
  expect(model.markFeatures[0]?.map(a => featureField(a, 'Name'))).toEqual([
    'e1',
  ])
  expect(model.annotations.map(a => featureField(a, 'kind'))).toEqual([
    'core',
    'site',
  ])
})
