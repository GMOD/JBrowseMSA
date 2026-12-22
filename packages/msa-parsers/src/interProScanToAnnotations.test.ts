import { expect, test } from 'vitest'

import { interProResponseToGFF } from './gff/index.ts'
import { interProScanResponseToAnnotations } from './interProScanToAnnotations.ts'

import type { InterProScanResults } from './types.ts'

const result = (ids: string[], accession: string): InterProScanResults => ({
  xref: ids.map(id => ({ id })),
  matches: [
    {
      signature: { accession, name: accession, description: '' },
      locations: [{ start: 1, end: 5 }],
    },
  ],
})

test('rows with the same sequence share one result, and each gets its domains', () => {
  const results = [result(['A', 'B'], 'PF1'), result(['C'], 'PF2')]
  expect(
    interProScanResponseToAnnotations({ results }).map(a => [
      a.id,
      a.accession,
    ]),
  ).toEqual([
    ['A', 'PF1'],
    ['B', 'PF1'],
    ['C', 'PF2'],
  ])
  const rows = interProResponseToGFF(results)
    .split('\n')
    .filter(line => line && !line.startsWith('#'))
    .map(line => line.split('\t')[0])
  expect(rows).toEqual(['A', 'B', 'C'])
})

test('a result with no xref id is left out', () => {
  const results = [result([], 'PF1'), result([''], 'PF2'), result(['C'], 'PF3')]
  expect(interProScanResponseToAnnotations({ results }).map(a => a.id)).toEqual(
    ['C'],
  )
})
