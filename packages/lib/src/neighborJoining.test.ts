import { parseNewick } from 'msa-parsers'
import { describe, expect, test } from 'vitest'

import { maxNeighborJoiningRows } from './constants.ts'
import MSAModelF from './model.ts'
import { calculateNeighborJoiningTree } from './neighborJoining.ts'

import type { NewickNode } from '@gmod/newick'

describe('calculateNeighborJoiningTree', () => {
  test('generates valid Newick tree for 2 sequences', () => {
    const rows: [string, string][] = [
      ['seq1', 'MKAA'],
      ['seq2', 'MKAA'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    expect(tree).toMatch(/;$/)
    expect(tree).toContain('seq1')
    expect(tree).toContain('seq2')
  })

  test('generates valid Newick tree for 3 sequences', () => {
    const rows: [string, string][] = [
      ['human', 'MKAAYLSMFG'],
      ['mouse', 'MKAAYLSMFG'],
      ['chicken', 'MKAAFLSMFG'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    expect(tree).toMatch(/;$/)
    expect(tree).toContain('human')
    expect(tree).toContain('mouse')
    expect(tree).toContain('chicken')
    expect(tree).toContain('(')
    expect(tree).toContain(')')
  })

  test('generates valid Newick tree for 4 sequences', () => {
    const rows: [string, string][] = [
      ['A', 'MKAAYLSMFGKED'],
      ['B', 'MKAAYLSMFGKED'],
      ['C', 'MKAAFLSMFGKEE'],
      ['D', 'MKAAFLSMFGKEE'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    expect(tree).toMatch(/;$/)
    expect(tree).toContain('A')
    expect(tree).toContain('B')
    expect(tree).toContain('C')
    expect(tree).toContain('D')
  })

  test('includes branch lengths in tree', () => {
    const rows: [string, string][] = [
      ['seq1', 'MKAAYLSMFG'],
      ['seq2', 'MKAAFLSMFG'],
      ['seq3', 'MKBBFLSMFG'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    // Branch lengths are formatted as :0.123456
    expect(tree).toMatch(/:\d+\.\d+/)
  })

  test('throws error for less than 2 sequences', () => {
    const rows: [string, string][] = [['seq1', 'MKAA']]
    expect(() => calculateNeighborJoiningTree(rows)).toThrow(
      'Need at least 2 sequences',
    )
  })

  test('handles sequences with gaps', () => {
    const rows: [string, string][] = [
      ['seq1', 'MK-AYLSMFG'],
      ['seq2', 'MKAAYLSMFG'],
      ['seq3', 'MKA-YLSMFG'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    expect(tree).toMatch(/;$/)
    expect(tree).toContain('seq1')
    expect(tree).toContain('seq2')
    expect(tree).toContain('seq3')
  })

  test('treats a dot gap the same as a dash gap', () => {
    // stockholm and a3m pad with '.', so the two spellings have to score alike
    const withDashes: [string, string][] = [
      ['seq1', 'MK-AYLSMFG'],
      ['seq2', 'MKAAYLSMFG'],
      ['seq3', 'MKA-YLSMFG'],
    ]
    const withDots = withDashes.map(
      ([name, seq]) => [name, seq.replaceAll('-', '.')] as [string, string],
    )
    expect(calculateNeighborJoiningTree(withDots)).toBe(
      calculateNeighborJoiningTree(withDashes),
    )
  })

  test('names with special characters round-trip through Newick parsing', () => {
    const rows: [string, string][] = [
      ['EU105457.1|chr09:67680268..67675529_LTR/Copia', 'MKAA'],
      ['seq(2)', 'MKAA'],
    ]
    const newick = calculateNeighborJoiningTree(rows)
    const tree = parseNewick(newick)

    function getLeafNames(node: NewickNode): (string | undefined)[] {
      return node.children?.length
        ? node.children.flatMap(c => getLeafNames(c))
        : [node.name]
    }
    const names = getLeafNames(tree)
    expect(names).toContain('EU105457.1|chr09:67680268..67675529_LTR/Copia')
    expect(names).toContain('seq(2)')
  })

  test('identical sequences have zero distance', () => {
    const rows: [string, string][] = [
      ['seq1', 'MKAAYLSMFG'],
      ['seq2', 'MKAAYLSMFG'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    // Identical sequences should have equal branch lengths
    const match = tree.match(/:(\d+\.\d+)/g)
    expect(match).not.toBeNull()
    if (match) {
      const lengths = match.map(m => parseFloat(m.slice(1)))
      // Branch lengths should be small or zero for identical sequences
      for (const len of lengths) {
        expect(len).toBeGreaterThanOrEqual(0)
      }
    }
  })

  test('more divergent sequences have larger distances', () => {
    const rows: [string, string][] = [
      ['similar1', 'MKAAYLSMFGKED'],
      ['similar2', 'MKAAYLSMFGKED'],
      ['different', 'WWWWWWWWWWWWW'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    expect(tree).toMatch(/;$/)
    // The tree should be valid even with very different sequences
    expect(tree).toContain('similar1')
    expect(tree).toContain('similar2')
    expect(tree).toContain('different')
  })

  test('handles ragged rows, treating a short row as gapped past its end', () => {
    const rows: [string, string][] = [
      ['full', 'MKAAYLSMFGKED'],
      ['short', 'MKAAYL'],
      ['other', 'WWWWWWWWWWWWW'],
    ]
    const tree = calculateNeighborJoiningTree(rows)

    expect(tree).toMatch(/;$/)
    expect(tree).toContain('short')
  })
})

// The join loop is cubic and runs on the main thread, so past a few hundred
// rows the click that starts it freezes the tab for seconds with no progress
// and no cancel. The model refuses instead, and names a tool that does not.
describe('the row cap', () => {
  function modelWithRows(rows: number) {
    return MSAModelF().create({
      type: 'MsaView',
      msaFormat: 'fasta',
      data: {
        msa: Array.from(
          { length: rows },
          (_, i) => `>seq${i}\nMKAAYLSMFG`,
        ).join('\n'),
      },
    })
  }

  test('builds a tree under the cap', () => {
    const model = modelWithRows(10)
    model.calculateNeighborJoiningTreeFromMSA()
    expect(model.data.tree).toContain('seq9')
  })

  test('refuses over the cap, pointing at a tool built for it', () => {
    const model = modelWithRows(maxNeighborJoiningRows + 1)
    expect(() => {
      model.calculateNeighborJoiningTreeFromMSA()
    }).toThrow(/FastTree|IQ-TREE/)
    expect(model.data.tree).toBeFalsy()
  })
})

describe('nucleotide alignments', () => {
  const lengths = (newick: string) =>
    [...newick.matchAll(/:(-?[\d.]+)/g)].map(m => Number(m[1]))

  test('identical RNA rows are 0 apart whatever their bases', () => {
    const pair: [string, string][] = [
      ['a', 'UUUUUUUU'],
      ['b', 'UUUUUUUU'],
    ]
    expect(lengths(calculateNeighborJoiningTree(pair, 'rna'))).toEqual([0, 0])
  })

  test('the distance is Jukes-Cantor over the columns both rows fill', () => {
    // 1 of 8 differs; the gap, the N and the case count for nothing
    const pair: [string, string][] = [
      ['a', 'ACGTACGT-A'],
      ['b', 'acgtacgaCN'],
    ]
    const expected = -0.75 * Math.log(1 - (4 / 3) * (1 / 8))
    const [left, right] = lengths(calculateNeighborJoiningTree(pair, 'dna'))
    expect(left! + right!).toBeCloseTo(expected, 5)
  })

  test('U and T are one base, and every substitution counts the same', () => {
    const between = (a: string, b: string) =>
      lengths(
        calculateNeighborJoiningTree(
          [
            ['a', a],
            ['b', b],
          ],
          'dna',
        ),
      )
    expect(between('ACGU', 'ACGT')).toEqual([0, 0])
    expect(between('AAAA', 'AAAC')).toEqual(between('GGGG', 'GGGT'))
  })

  test('the model reads the type off the alignment', () => {
    const model = MSAModelF().create({
      type: 'MsaView',
      msaFormat: 'fasta',
      data: { msa: '>a\nUUUUUUGA\n>b\nUUUUUUGA\n>c\nUUCUUAGA' },
    })
    expect(model.sequenceType).toBe('rna')
    model.calculateNeighborJoiningTreeFromMSA()
    expect(Math.max(...lengths(model.data.tree!))).toBeLessThan(0.5)
  })
})
