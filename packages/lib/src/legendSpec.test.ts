import { expect, test } from 'vitest'

import { MIN_LEGEND_ITEMS, fittedLegendEntries } from './legendSpec.ts'

import type { LegendSection } from './legendSpec.ts'

function section(id: string, count: number): LegendSection {
  return {
    id,
    title: id,
    items: Array.from({ length: count }, (_, i) => ({
      value: `${id}${i}`,
      label: `${id}${i}`,
      color: '#888888',
    })),
  }
}

const swatches = (entries: { kind: string }[]) =>
  entries.filter(e => e.kind === 'swatch').length
const mores = (entries: { label: string }[]) =>
  entries.filter(e => e.label.endsWith(' more')).map(e => e.label)

test('a legend with room lists every row of a section past the minimum', () => {
  const entries = fittedLegendEntries(
    { sections: [section('clade', 23)] },
    rows => rows.length <= 40,
  )
  expect(swatches(entries)).toBe(23)
  expect(mores(entries)).toEqual([])
})

test('the longest section loses rows first, down to the room', () => {
  const entries = fittedLegendEntries(
    { sections: [section('clade', 60), section('region', 5)] },
    rows => rows.length <= 40,
  )
  expect(entries).toHaveLength(40)
  expect(entries.filter(e => e.key.startsWith('region:'))).toHaveLength(6)
  expect(mores(entries)).toEqual(['+28 more'])
})

test('a legend short of room still lists the minimum and a count', () => {
  const entries = fittedLegendEntries(
    { sections: [section('clade', 23)] },
    () => false,
  )
  expect(swatches(entries)).toBe(MIN_LEGEND_ITEMS)
  expect(mores(entries)).toEqual(['+3 more'])
})

test('a section of thousands takes a handful of measurements', () => {
  let calls = 0
  const entries = fittedLegendEntries(
    { sections: [section('strain', 200_000)] },
    rows => {
      calls += 1
      return rows.length <= 300
    },
  )
  expect(entries).toHaveLength(300)
  expect(calls).toBeLessThan(40)
})
