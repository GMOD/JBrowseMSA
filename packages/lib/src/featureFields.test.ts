import { gffToAnnotations, parseGFF } from 'msa-parsers'
import { expect, test } from 'vitest'

import { featureField } from './featureFields.ts'
import { featuresToAnnotations } from './featuresLayer.ts'

const [gene, reverse, domain] = gffToAnnotations(
  parseGFF(
    [
      'A\tx\tgene\t1\t30\t.\t+\t.\tName=g1',
      'A\tx\tgene\t40\t60\t.\t-\t.\tName=g2',
      'A\tx\tprotein_match\t5\t9\t.\t.\t.\tName=PF1',
    ].join('\n'),
  ),
)

test('a GFF feature gives its strand, its span and its type', () => {
  const read = (field: string) =>
    [gene, reverse, domain].map(a => featureField(a!, field))
  expect(read('strand')).toEqual(['+', '-', undefined])
  expect(read('start')).toEqual(['1', '40', '5'])
  expect(read('end')).toEqual(['30', '60', '9'])
  expect(read('type')).toEqual(['gene', 'gene', 'protein_match'])
})

test('a features record gives the same fields', () => {
  const [a, b] = featuresToAnnotations([
    { row: 'A', start: 3, end: 8, name: 'x', type: 'helix', strand: '-' },
    { row: 'A', start: 3, end: 8 },
  ])
  const fields = ['strand', 'start', 'end', 'type']
  expect(fields.map(f => featureField(a!, f))).toEqual(['-', '3', '8', 'helix'])
  expect(fields.map(f => featureField(b!, f))).toEqual([
    undefined,
    '3',
    '8',
    undefined,
  ])
})
