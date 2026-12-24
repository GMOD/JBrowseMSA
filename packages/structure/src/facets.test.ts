// @vitest-environment jsdom
import { MSAModelF } from 'react-msaview'
import { expect, test } from 'vitest'

import { facetsByRowField } from './facets.ts'

test('facets keep the order their values first appear in, numbers included', () => {
  const rows = ['a', 'b', 'c']
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa: rows.map(row => `>${row}\nMK`).join('\n'),
      treeMetadata: JSON.stringify({
        a: { cluster: '10' },
        b: { cluster: '2' },
        c: { cluster: '10' },
      }),
    },
    residueMappings: rows.map(row => ({
      row,
      structure: { id: `AF-${row}` },
      segments: [{ rowStart: 1, rowEnd: 2, structStart: 1, structEnd: 2 }],
    })),
  })
  expect(
    facetsByRowField(model, 'cluster').map(f => [f.label, f.structureIds]),
  ).toEqual([
    ['10', ['AF-a', 'AF-c']],
    ['2', ['AF-b']],
  ])
})
