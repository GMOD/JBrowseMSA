import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import { barTrackValues } from './components/tracks/drawTracks.ts'
import { expandSpec, residueLabel } from './expandSpec.ts'
import stateModelFactory from './model.ts'

test('a long-form snapshot passes through unchanged', () => {
  const snapshot = {
    type: 'MsaView',
    relativeTo: 'a',
    msaFilehandle: { uri: 'x.fa' },
    highlights: [
      { start: 1, end: 3 },
      { row: 'a', start: 2, end: 2 },
    ],
    columnTracks: [
      { id: 't', name: 'T', mark: 'bar' as const, values: [1], row: 'a' },
    ],
  }
  expect(expandSpec(snapshot)).toEqual(snapshot)
})

test('marks pass through as written, an empty list included', () => {
  const marks = [
    {
      mark: 'features',
      filter: [{ field: 'type', oneOf: ['modified_base'] }],
      height: { band: 1 },
    },
  ]
  expect(expandSpec({ query: 'a', marks })).toEqual({ relativeTo: 'a', marks })
  expect(expandSpec({ marks: [] })).toEqual({ marks: [] })
})

test('expanding twice gives what expanding once does', () => {
  const spec = {
    query: 'Human',
    msa: 'https://example.com/a.afa',
    highlights: ['102-292 DNA-binding', 175],
    region: '170-290',
    columnTracks: [{ name: 'ClinVar', start: 3, values: [1, 2] }],
  }
  const once = expandSpec(spec)
  expect(expandSpec(once)).toEqual(once)
})

test('msa and tree take a url or the text itself', () => {
  expect(expandSpec({ msa: 'a.afa', tree: 'a.nh' })).toEqual({
    msaFilehandle: { uri: 'a.afa', locationType: 'UriLocation' },
    treeFilehandle: { uri: 'a.nh', locationType: 'UriLocation' },
  })
  expect(expandSpec({ msa: '>a\nAC\n>b\nAD', tree: '(a,b);' })).toEqual({
    data: { msa: '>a\nAC\n>b\nAD', tree: '(a,b);' },
  })
})

test('query sets relativeTo, and an explicit relativeTo wins', () => {
  expect(expandSpec({ query: 'Human' })).toEqual({ relativeTo: 'Human' })
  expect(expandSpec({ query: 'Human', relativeTo: 'Mouse' })).toEqual({
    relativeTo: 'Mouse',
  })
})

test('highlight shorthand: a residue, a labeled range, on the query row', () => {
  expect(
    expandSpec({ query: 'H', highlights: [175, '248', '102-292 DNA-binding'] })
      .highlights,
  ).toEqual([
    { row: 'H', start: 175, end: 175, label: residueLabel },
    { row: 'H', start: 248, end: 248, label: residueLabel },
    { row: 'H', start: 102, end: 292, label: 'DNA-binding' },
  ])
})

test('without a query, shorthand highlights are alignment columns', () => {
  expect(expandSpec({ highlights: [5, '1-3 head'] }).highlights).toEqual([
    { start: 5, end: 5 },
    { start: 1, end: 3, label: 'head' },
  ])
})

test('object entries default to the query row, and row: null opts out', () => {
  expect(
    expandSpec({
      query: 'H',
      highlights: [
        { start: 1, end: 2, color: 'red' },
        { row: null, start: 3, end: 4 },
        { rows: ['a', 'b'] },
      ],
    }).highlights,
  ).toEqual([
    { row: 'H', start: 1, end: 2, color: 'red' },
    { start: 3, end: 4 },
    { rows: ['a', 'b'] },
  ])
})

test('region takes "start-end" on the query row', () => {
  expect(expandSpec({ query: 'H', region: '170-290' }).region).toEqual({
    row: 'H',
    start: 170,
    end: 290,
  })
  expect(expandSpec({ region: '10-20' }).region).toEqual({ start: 10, end: 20 })
})

test('a span written end first reads in order', () => {
  expect(expandSpec({ region: '20-10' }).region).toEqual({ start: 10, end: 20 })
  expect(expandSpec({ highlights: ['9-3 loop'] }).highlights).toEqual([
    { start: 3, end: 9, label: 'loop' },
  ])
})

test('a malformed span names itself', () => {
  expect(() => expandSpec({ highlights: ['R175'] })).toThrow(/highlight "R175"/)
  expect(() => expandSpec({ region: '170..290' })).toThrow(/region "170..290"/)
})

test('column tracks take id, kind and row from what they carry', () => {
  expect(
    expandSpec({
      query: 'H',
      columnTracks: [
        { name: 'ClinVar pathogenic', values: [1] },
        { name: 'ClinVar pathogenic', values: [2] },
        { name: 'SS', values: 'HHE' },
        { name: 'Contacts', arcs: [{ start: 1, end: 5 }], row: null },
        { name: 'Pfam', features: [{ start: 2, end: 9, name: 'SH3' }] },
      ],
    }).columnTracks,
  ).toEqual([
    {
      id: 'clinvar-pathogenic',
      name: 'ClinVar pathogenic',
      mark: 'bar',
      row: 'H',
      values: [1],
    },
    {
      id: 'clinvar-pathogenic-2',
      name: 'ClinVar pathogenic',
      mark: 'bar',
      row: 'H',
      values: [2],
    },
    { id: 'ss', name: 'SS', mark: 'text', row: 'H', values: 'HHE' },
    {
      id: 'contacts',
      name: 'Contacts',
      mark: 'link',
      arcs: [{ start: 1, end: 5 }],
    },
    {
      id: 'pfam',
      name: 'Pfam',
      mark: 'features',
      row: 'H',
      features: [{ start: 2, end: 9, name: 'SH3' }],
    },
  ])
})

test("a track named as one of the viewer's own takes an id apart from it", () => {
  const spec = {
    msa: '>a\nMKAA\n>b\nMKAA\n',
    columnTracks: [
      { name: 'Conservation', values: [0, 0, 0, 9] },
      { name: 'Conservation', values: [9, 0, 0, 0] },
    ],
  }
  const model = stateModelFactory().create({
    type: 'MsaView',
    ...expandSpec(spec),
  })
  expect(model.columnTracks.map(t => t.id)).toEqual([
    'conservation-2',
    'conservation-3',
  ])
  expect(barTrackValues(model, 'conservation')).toEqual([1, 1, 1, 1])
  expect(barTrackValues(model, 'conservation-2')).toEqual([0, 0, 0, 1])
  expect(barTrackValues(model, 'conservation-3')).toEqual([1, 0, 0, 0])
  expect(model.dataWarnings).toEqual([])
})

test('start pads the positions before it', () => {
  expect(
    expandSpec({
      columnTracks: [
        { name: 'b', start: 3, values: [7, 8] },
        { name: 't', start: 2, values: 'X' },
      ],
    }).columnTracks,
  ).toMatchObject([
    { mark: 'bar', values: [null, null, 7, 8] },
    { mark: 'text', values: ' X' },
  ])
})

test("a link's 11.x data is a text track's values, padded by start", () => {
  const legacy = { name: 't', start: 3, data: 'X' }
  expect(expandSpec({ columnTracks: [legacy] }).columnTracks).toEqual([
    { id: 't', name: 't', mark: 'text', values: '  X' },
  ])
})

test('a track with nothing to draw says so', () => {
  expect(() => expandSpec({ columnTracks: [{ name: 'empty' }] })).toThrow(
    /"empty" has no values, arcs or features/,
  )
})

test('a residue highlight is labeled with the letter at that position', () => {
  const model = stateModelFactory().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    ...expandSpec({
      query: 's1',
      msa: '>s1\nA-CDE\n>s2\nABCDE\n',
      highlights: [3, '2 {residue} at {position}'],
    }),
  })
  // residue 3 of s1 is D, which the gap puts in column 4
  expect(model.resolvedHighlights.map(h => h.label)).toEqual(['D3', 'C at 2'])
})

test("a column track's color is shorthand the model reads into the color object its mark paints through", () => {
  const spec = {
    msa: '>a\nMK\n>b\nMK',
    columnTracks: [
      { name: 'Bars', values: [1], color: 'red' },
      { name: 'Cells', mark: 'rect' as const, values: [1], color: 'blue' },
    ],
  }
  const model = stateModelFactory().create({
    ...expandSpec(spec),
    type: 'MsaView',
  })
  expect(getSnapshot(model).columnTracks).toEqual([
    {
      id: 'bars',
      name: 'Bars',
      mark: 'bar',
      values: [1],
      encoding: { color: { value: 'red' } },
    },
    {
      id: 'cells',
      name: 'Cells',
      mark: 'rect',
      values: [1],
      encoding: { color: { value: 'blue' } },
    },
  ])
})

test('a track starting past position 1 has no value before it', () => {
  const values = [70, 80, 99]
  const encoding = { color: { scale: { type: 'linear' as const } } }
  const model = stateModelFactory().create({
    type: 'MsaView',
    ...expandSpec({
      msa: '>a\nACDEF\n>b\nACDEF\n',
      columnTracks: [
        { name: 'cells', mark: 'rect', start: 3, values, encoding },
        { name: 'bars', mark: 'bar', start: 3, values, encoding },
      ],
    }),
  })
  for (const id of ['cells', 'bars']) {
    expect(model.columnTrackContent.get(id)?.raw).toEqual([
      undefined,
      undefined,
      ...values,
    ])
    expect(model.columnTrackColors.get(id)?.columns?.slice(0, 3)).toEqual([
      undefined,
      undefined,
      '#440154',
    ])
  }
})
