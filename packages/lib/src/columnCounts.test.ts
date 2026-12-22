import { describe, expect, test } from 'vitest'

import {
  columnCountsFromColumns,
  columnCountsFromRows,
  letterOfResidueSlot,
} from './columnCounts.ts'

describe('columnCounts', () => {
  test('tallies residues and gaps per column', () => {
    const counts = columnCountsFromRows(['AC-', 'AG.', 'AC-'])
    expect(counts.numColumns).toBe(3)
    expect(counts.count(0, 'A')).toBe(3)
    expect(counts.count(1, 'C')).toBe(2)
    expect(counts.count(1, 'G')).toBe(1)
    expect(counts.total(2)).toBe(3)
    expect(counts.gapCount(2)).toBe(3)
    expect(counts.gapCount(0)).toBe(0)
  })

  test('counts both gap characters, and neither as a residue', () => {
    const counts = columnCountsFromColumns(['-.A'])
    expect(counts.count(0, '-')).toBe(1)
    expect(counts.count(0, '.')).toBe(1)
    expect(counts.gapCount(0)).toBe(2)
    expect(counts.residueEntries(0)).toEqual([['A', 1]])
    expect(counts.lettersPresent).toEqual(new Set(['A']))
  })

  test('folds case, so lowercase (a3m insertions) counts as its residue', () => {
    const counts = columnCountsFromColumns(['aA'])
    expect(counts.count(0, 'A')).toBe(2)
  })

  test('digits and punctuation do not land on letter slots', () => {
    // a plain `code & 31` would fold '0' onto 'P' and '!' onto 'A'
    const counts = columnCountsFromColumns(['0!'])
    expect(counts.count(0, 'P')).toBe(0)
    expect(counts.count(0, 'A')).toBe(0)
    expect(counts.residueEntries(0)).toEqual([['?', 2]])
  })

  test('ragged rows: the widest row sets the column count', () => {
    const counts = columnCountsFromRows(['AAAA', 'AA'])
    expect(counts.numColumns).toBe(4)
    expect(counts.total(0)).toBe(2)
    expect(counts.total(3)).toBe(2)
  })

  test('a short row counts as gapped to the end, as its padded form does', () => {
    const ragged = columnCountsFromRows(['AAAA', 'AA'])
    const padded = columnCountsFromRows(['AAAA', 'AA--'])
    for (let col = 0; col < 4; col++) {
      expect(ragged.gapCount(col)).toBe(padded.gapCount(col))
      expect(ragged.total(col)).toBe(padded.total(col))
    }
    expect(columnCountsFromRows(['AA'], 3).gapCount(2)).toBe(1)
  })

  test('entropy is taken over the non-gap residues only', () => {
    const counts = columnCountsFromColumns(['AAAA', 'AACC', 'ACGT', 'AC--'])
    // fully conserved: no choice left to make
    expect(counts.entropy(0)).toBeCloseTo(0, 10)
    // even two-way and four-way splits
    expect(counts.entropy(1)).toBeCloseTo(1, 10)
    expect(counts.entropy(2)).toBeCloseTo(2, 10)
    // the two gaps do not turn a 1-bit choice into a 2-bit one
    expect(counts.entropy(3)).toBeCloseTo(1, 10)
  })

  test('an all-gap column has no entropy rather than NaN', () => {
    expect(columnCountsFromColumns(['----']).entropy(0)).toBe(0)
  })

  test('residue slots round-trip to their letters', () => {
    const counts = columnCountsFromColumns(['WY'])
    const slots: number[] = []
    counts.forEachResidue(0, slot => {
      slots.push(slot)
    })
    expect(slots.map(letterOfResidueSlot)).toEqual(['W', 'Y'])
  })
})

describe('tallying many columns', () => {
  const width = 1300
  const rows = ['ACDE-', 'acd..', 'WY*?'].map((motif, i) =>
    motif.repeat(width).slice(0, width - i * 7),
  )

  test('a row wider than one tally block counts every column once', () => {
    const counts = columnCountsFromRows(rows, width)
    for (let col = 0; col < width; col++) {
      const letters = rows.map(row => row[col] ?? '-')
      expect(counts.total(col)).toBe(3)
      expect(counts.gapCount(col)).toBe(
        letters.filter(l => l === '-' || l === '.').length,
      )
    }
    expect(counts.count(width - 1, 'E')).toBe(0)
    expect(counts.lettersPresent).toEqual(new Set('ACDEWY*?'))
  })

  test('counts without some columns equal the counts of rows without them', () => {
    const counts = columnCountsFromRows(rows, width)
    const hidden = [0, 1, 511, 512, 700, width - 1]
    const kept = counts.withoutColumns(hidden)
    const direct = columnCountsFromRows(
      rows.map(row =>
        row
          .split('')
          .filter((_, i) => !hidden.includes(i))
          .join(''),
      ),
      width - hidden.length,
    )
    expect(kept.numColumns).toBe(width - hidden.length)
    for (let col = 0; col < kept.numColumns; col++) {
      expect(kept.total(col)).toBe(direct.total(col))
      expect(kept.gapCount(col)).toBe(direct.gapCount(col))
      expect(kept.residueEntries(col)).toEqual(direct.residueEntries(col))
    }
    expect(counts.withoutColumns([])).toBe(counts)
    expect(counts.withoutColumns([...Array(width).keys()]).numColumns).toBe(0)
  })
})
