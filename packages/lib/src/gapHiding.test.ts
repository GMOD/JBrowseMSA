// @vitest-environment jsdom
import { autorun } from 'mobx'
import { expect, test } from 'vitest'

import MSAModelF from './model.ts'

function makeModel(snapshot: Record<string, unknown>) {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    ...snapshot,
  })
  model.setWidth(800)
  return model
}

const gapless = ['A', 'B', 'C', 'D', 'E'].map(n => `>${n}\nMKWL`).join('\n')
const tree = '((A:1,B:1):1,(C:1,(D:1,E:1):1):1);'

function parentOf(model: ReturnType<typeof makeModel>, tip: string) {
  return model.leaves.find(l => l.data.name === tip)!.parent!.data.id
}

test('a collapsed clade has no sequence, so it counts toward no column being gappy', () => {
  for (const facet of [undefined, { field: 'group' }]) {
    const model = makeModel({
      data: {
        msa: gapless,
        tree,
        treeMetadata: JSON.stringify({ A: { group: 'x' }, B: { group: 'x' } }),
      },
      facet,
      allowedGappyness: 50,
    })
    const clades = [parentOf(model, 'A'), parentOf(model, 'D')]
    for (const id of clades) {
      model.toggleCollapsed(id)
    }
    expect(model.numRows).toBe(3)
    expect(model.numColumns).toBe(4)
  }
})

test('facet bands with no tree keep their columns while a row is hidden', () => {
  const model = makeModel({
    data: {
      msa: gapless,
      treeMetadata: JSON.stringify({ A: { group: 'x' }, B: { group: 'y' } }),
    },
    facet: { field: 'group' },
    allowedGappyness: 50,
  })
  model.toggleCollapsed(model.leaves[0]!.data.id)
  expect([model.numRows, model.numColumns]).toEqual([4, 4])
})

test('a tree tip the alignment lacks counts toward no column being gappy', () => {
  const model = makeModel({
    data: { msa: gapless, tree: `(${tree.slice(0, -1)},(v,w,x,y,z));` },
    allowedGappyness: 50,
  })
  expect([model.numRows, model.numColumns]).toEqual([10, 4])
})

test('at 100, the default, the columns holding only gaps are hidden', () => {
  const model = makeModel({ data: { msa: '>A\nMK--AA\n>B\nMK-.AA' } })
  expect(model.allowedGappyness).toBe(100)
  expect(model.gappyColumns).toEqual([2, 3])
  model.setHideGaps(false)
  expect(model.numColumns).toBe(6)
})

test('a row filter hides the columns only the rows it drops fill', () => {
  const model = makeModel({
    data: {
      msa: '>A\nMK--AA\n>B\nMK--AA\n>C\nMRWWAA',
      treeMetadata: JSON.stringify({ A: { h: 'x' }, B: { h: 'x' } }),
    },
  })
  expect(model.gappyColumns).toEqual([])
  model.setRows({ filter: [{ field: 'h', equal: 'x' }] })
  expect(model.rowNames).toEqual(['A', 'B'])
  expect(model.gappyColumns).toEqual([2, 3])
})

test('a re-sort that hides the same columns keeps the list, and what reads it', () => {
  const model = makeModel({ data: { msa: '>A\nMK-A\n>B\nMK-A' } })
  const lists: number[][] = []
  const dispose = autorun(() => {
    lists.push(model.gappyColumns)
  })
  model.setRowSort(['B', 'A'])
  expect(model.rowNames).toEqual(['B', 'A'])
  expect(lists).toEqual([[2]])
  dispose()
})

test('a threshold of 0 keeps the columns with no gap', () => {
  const model = makeModel({
    data: { msa: '>A\nMK-A\n>B\nMKWA' },
    allowedGappyness: 0,
  })
  expect(model.gappyColumns).toEqual([2])
})

test('the column statistics count the visible columns, and the type every column', () => {
  const model = makeModel({
    data: { msa: '>A\nAC-W\n>B\nAC-G\n>C\nACLG' },
    allowedGappyness: 60,
  })
  expect(model.gappyColumns).toEqual([2])
  expect(model.colStats.numColumns).toBe(3)
  expect(model.colStats.residueEntries(2)).toEqual([
    ['G', 2],
    ['W', 1],
  ])
  // the hidden column's L makes it a protein
  expect(model.sequenceType).toBe('amino')
})
