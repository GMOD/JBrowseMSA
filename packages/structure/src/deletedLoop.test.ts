import { afterEach, expect, test, vi } from 'vitest'

import { findStructures, networkLookups } from './lookup.ts'

// a construct that cuts residues 41-55 of its protein out. RCSB still reads
// it as one stretch of UniProt from residue 1
const protein =
  'MKTAYIAKQRQISFVKSHFSRQLEERLGLIEVQAPILSRVGDGTQDNLSGAEKAVQVKVKALPDAQFEVVHSLAKWKRQTLGQHDFSAGEGLYTHMKALRPDEDR'
const construct = protein.slice(0, 40) + protein.slice(55)

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a row residue past a loop the construct deletes lands on its own residue', async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(
      Response.json({
        data: {
          entry: {
            polymer_entities: [
              {
                rcsb_id: '9XYZ_1',
                entity_poly: {
                  type: 'polypeptide(L)',
                  pdbx_seq_one_letter_code: construct,
                  pdbx_seq_one_letter_code_can: construct,
                },
                rcsb_polymer_entity_container_identifiers: {
                  auth_asym_ids: ['A'],
                },
                rcsb_polymer_entity_align: [
                  {
                    reference_database_name: 'UniProt',
                    reference_database_accession: 'P69905',
                    aligned_regions: [
                      {
                        entity_beg_seq_id: 1,
                        ref_beg_seq_id: 1,
                        length: construct.length,
                      },
                    ],
                  },
                ],
                uniprots: [
                  {
                    rcsb_id: 'P69905',
                    rcsb_uniprot_protein: { sequence: protein },
                  },
                ],
              },
            ],
          },
        },
      }),
    ),
  )
  const found = await findStructures({
    rowName: 'P69905',
    rowSequence: protein,
    lookups: {
      ...networkLookups(),
      alphaFoldModels: () => Promise.resolve([]),
      canonicalSequence: () => Promise.resolve(protein),
      labelChain: () => Promise.resolve('A'),
      experimental: () =>
        Promise.resolve([
          {
            pdbId: '9XYZ',
            method: 'X-ray',
            start: 1,
            end: 105,
            coverage: 1,
            chains: ['A'],
          },
        ]),
    },
  })
  for (const segment of found.candidates[0]!.mapping.segments) {
    expect(protein.slice(segment.rowStart - 1, segment.rowEnd)).toBe(
      construct.slice(segment.structStart - 1, segment.structEnd),
    )
  }
  expect(found.candidates[0]!.mapping.segments).toHaveLength(2)
})
