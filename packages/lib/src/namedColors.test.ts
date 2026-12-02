// A constant color with a name, `{value, name}`: one legend row of its color
// wherever a drawn record paints through it.
import { expect, test } from 'vitest'

import { legendEntries } from './legendSpec.ts'
import stateModelFactory from './model.ts'
import { declarationKey, namedColor } from './scales.ts'
import { partWarnings } from './unreadMembers.ts'

import type { ColorChannel } from './scales.ts'

type Snapshot = NonNullable<
  Parameters<ReturnType<typeof stateModelFactory>['create']>[0]
>

const row = 'ACDEFGHIKL'
const msa = `>a\n${row}\n>b\n${row}`

function makeModel(snapshot: Omit<Snapshot, 'type'> = {}) {
  const model = stateModelFactory().create({
    type: 'MsaView',
    data: { msa },
    features: [{ row: 'a', start: 1, end: 5, name: 'geneA', type: 'gene' }],
    ...snapshot,
  })
  model.setWidth(1000)
  return model
}

const reference = { label: 'reference', color: '#e41a1c' }

test('a named constant lists one row of its color under its name, which hides nothing', () => {
  const model = makeModel({
    marks: [],
    labels: {
      encoding: {
        color: {
          value: '#e41a1c',
          name: 'reference',
          legend: { title: 'Rows' },
        },
      },
    },
  })
  const [section] = model.legends
  expect(section).toMatchObject({ title: 'Rows', items: [reference] })
  expect(section!.hides).toBeUndefined()
  const swatch = legendEntries({ sections: [section!] }).find(
    e => e.kind === 'swatch',
  )
  expect(swatch?.toggle).toBeUndefined()
})

test('a constant with no name lists nothing', () => {
  const model = makeModel({
    labels: { encoding: { color: { value: '#e41a1c' } } },
    marks: [],
  })
  expect(model.legends).toEqual([])
})

test('records under one title share a section, listing each color and name once', () => {
  const model = makeModel({
    marks: [],
    labels: {
      encoding: {
        color: {
          value: '#e41a1c',
          name: 'reference',
          legend: { title: 'Rows' },
        },
      },
    },
    rows: {
      color: { value: '#e41a1c', name: 'reference', legend: { title: 'Rows' } },
    },
    branches: {
      encoding: {
        color: { value: '#377eb8', name: 'tree', legend: { title: 'Rows' } },
      },
    },
    nodes: {
      encoding: {
        color: { value: '#377eb8', name: 'tree', legend: { title: 'Nodes' } },
      },
    },
  })
  expect(model.legends.map(s => [s.title, s.items])).toEqual([
    ['Rows', [reference, { label: 'tree', color: '#377eb8' }]],
    ['Nodes', [{ label: 'tree', color: '#377eb8' }]],
  ])
})

test("a column track's named constant takes the track's name as its title while shown", () => {
  const model = makeModel({
    marks: [],
    columnTracks: [
      {
        id: 'cons',
        name: 'Conserved',
        mark: 'bar',
        values: [1, 0.5],
        encoding: { color: { value: '#2c7fb8', name: 'site score' } },
      },
    ],
  })
  expect(model.legends).toMatchObject([
    {
      title: 'Conserved',
      items: [{ label: 'site score', color: '#2c7fb8' }],
    },
  ])
  model.toggleTrack('cons')
  expect(model.legends).toEqual([])
})

test('feature records inheriting a named top-level constant list it once, and a panel naming its own lists under its name', () => {
  const model = makeModel({
    encoding: { color: { value: '#333333', name: 'gene' } },
    rowPanels: [
      { mark: 'features', coordinates: 'alignment' },
      {
        mark: 'features',
        coordinates: 'alignment',
        name: 'Calls',
        encoding: { color: { value: '#ff0000', name: 'call' } },
      },
    ],
  })
  expect(model.legends.map(s => [s.title, s.items])).toEqual([
    ['', [{ label: 'gene', color: '#333333' }]],
    ['Calls', [{ label: 'call', color: '#ff0000' }]],
  ])
})

test('a constant keys on its title alone, across tables', () => {
  const key = (spec: { value: string; name: string }, field: string) =>
    declarationKey({ spec, field, table: 'rows' })
  expect(key({ value: '#000000', name: 'a' }, 'T')).toBe(
    key({ value: '#ffffff', name: 'b' }, 'T'),
  )
  expect(
    namedColor({ value: '#000000', name: 'a', legend: { title: 'T' } }, 'U')
      ?.key,
  ).toBe(key({ value: '#000000', name: 'a' }, 'T'))
  const channel: ColorChannel = { field: 'clade', name: 'a' }
  expect(namedColor(channel)).toBeUndefined()
})

test("a part's color object reads name beside value", () => {
  expect(
    partWarnings({ rows: { color: { value: '#000000', name: 'all' } } }),
  ).toEqual([])
})
