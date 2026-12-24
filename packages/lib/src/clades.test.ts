// @vitest-environment jsdom
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test, vi } from 'vitest'

import {
  bracketBarWidth,
  bracketGap,
  maxCladeGutterWidth,
} from './components/tree/cladeBrackets.ts'
import MSAModelF from './model.ts'

import type * as FetchUtils from './fetchUtils.ts'
import type { Clade } from './types.ts'

// uri -> resolver of the fetch a filehandle autorun kicked off
const inFlight = new Map<string, (text: string) => void>()

vi.mock('@jbrowse/core/util/io', () => ({
  openLocation: (loc: { uri: string }) => loc,
}))

vi.mock('./fetchUtils.ts', async importOriginal => ({
  ...(await importOriginal<typeof FetchUtils>()),
  fetchTextWithProgress: (loc: { uri: string }) =>
    new Promise<string>(resolve => {
      inFlight.set(loc.uri, resolve)
    }),
}))

function flush() {
  return new Promise(resolve => setTimeout(resolve, 0))
}

const msa = `>A
MKAA
>B
MKAA
>C
MRAA
>D
MRAA`

const tree = '((A,B),(C,D));'

const defaultFill = 'rgba(255, 243, 196, 0.6)'

function makeModel(clades: Clade[], treeText = tree) {
  const model = MSAModelF().create({
    id: 'clades-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa, tree: treeText },
    clades,
  })
  model.setWidth(800)
  return model
}

test('an MRCA and its tip count resolve to the rows the clade covers', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, mark: 'band' }])
  expect(model.rowNames).toEqual(['A', 'B', 'C', 'D'])
  expect(model.resolvedClades).toMatchObject([
    { rows: [0, 1], mark: 'band', color: defaultFill },
  ])
})

test('two tips address a clade of any size', () => {
  const model = makeModel([{ mrca: ['A', 'D'], tips: 4, mark: 'band' }])
  expect(model.resolvedClades[0]!.rows).toEqual([0, 3])
})

test('a tip count the tree disagrees with drops the clade', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 3, mark: 'band' }])
  expect(model.resolvedClades).toEqual([])
})

test('an unknown tip name drops the clade', () => {
  const model = makeModel([{ mrca: ['A', 'nope'], tips: 2, mark: 'band' }])
  expect(model.resolvedClades).toEqual([])
})

test('a tip name two rows share drops the clade', () => {
  const model = makeModel(
    [{ mrca: ['A', 'C'], tips: 2, mark: 'band' }],
    '((A,B),(A,D));',
  )
  expect(model.resolvedClades).toEqual([])
})

test('a range covers the run between its ends, given in either order', () => {
  const forward = makeModel([{ range: ['B', 'D'], tips: 3, mark: 'band' }])
  const backward = makeModel([{ range: ['D', 'B'], tips: 3, mark: 'band' }])
  expect(forward.resolvedClades[0]!.rows).toEqual([1, 3])
  expect(backward.resolvedClades[0]!.rows).toEqual([1, 3])
})

test("a range's tip count is checked against the length of the run", () => {
  const model = makeModel([{ range: ['B', 'D'], tips: 2, mark: 'band' }])
  expect(model.resolvedClades).toEqual([])
})

test('a color with no alpha of its own draws translucent', () => {
  const model = makeModel([
    { mrca: ['A', 'B'], tips: 2, mark: 'band', color: '#e41a1c' },
    { mrca: ['C', 'D'], tips: 2, mark: 'band', color: 'rgba(0,0,0,0.9)' },
  ])
  expect(model.resolvedClades.map(c => c.color)).toEqual([
    'rgba(228, 26, 28, 0.6)',
    'rgba(0,0,0,0.9)',
  ])
})

test('a collapsed neighbour moves the rows and keeps the clade', () => {
  const model = makeModel([{ mrca: ['C', 'D'], tips: 2, mark: 'band' }])
  model.toggleCollapsed(model.root.children![0]!.data.id)
  expect(model.rowNames.slice(1)).toEqual(['C', 'D'])
  expect(model.resolvedClades[0]!.rows).toEqual([1, 2])
})

test('a range counts the tips a collapsed row inside it stands for', () => {
  const model = makeModel([
    { range: ['A', 'D'], tips: 4, mark: 'band' },
    { range: ['B', 'C'], tips: 2, mark: 'band' },
    { mrca: ['A', 'D'], tips: 4, mark: 'band' },
  ])
  model.toggleCollapsed(model.root.children![1]!.data.id)
  expect(model.rowNames).toHaveLength(3)
  expect(model.resolvedClades.map(c => c.rows)).toEqual([
    [0, 2],
    [1, 2],
    [0, 2],
  ])
})

test('a range counts tips in the order the tree draws them', () => {
  const model = makeModel([{ range: ['C', 'B'], tips: 4, mark: 'band' }])
  expect(model.resolvedClades).toEqual([])

  const [ab] = model.root.children!.map(c => c.data.id)
  model.toggleRotated(model.root.data.id)
  model.toggleCollapsed(ab!)
  expect(model.rowNames.slice(0, 2)).toEqual(['C', 'D'])
  expect(model.resolvedClades[0]!.rows).toEqual([0, 2])
})

test('setClades replaces the layer', () => {
  const model = makeModel([])
  expect(model.resolvedClades).toEqual([])
  model.setClades([{ mrca: ['C', 'D'], tips: 2, mark: 'band' }])
  expect(model.resolvedClades[0]!.rows).toEqual([2, 3])
})

test('no bracket mark leaves no gutter', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, mark: 'band' }])
  expect(model.cladeGutterWidth).toBe(0)
  expect(model.treeAreaWidthMinusMargin).toBe(
    model.effectiveTreeAreaWidth - model.marginLeft,
  )
})

test('a bracket reserves a gutter the tip labels stay clear of', () => {
  const bar = makeModel([{ mrca: ['A', 'B'], tips: 2, mark: 'bracket' }])
  const labelled = makeModel([
    { mrca: ['A', 'B'], tips: 2, mark: 'bracket', label: 'clade I' },
  ])
  expect(bar.cladeGutterWidth).toBeGreaterThan(0)
  expect(labelled.cladeGutterWidth).toBeGreaterThan(bar.cladeGutterWidth)
  expect(labelled.treeAreaWidthMinusMargin).toBe(
    labelled.effectiveTreeAreaWidth -
      labelled.marginLeft -
      labelled.cladeGutterWidth,
  )
})

test('a band carrying a label takes the gutter for the label alone', () => {
  const highlight = makeModel([
    { mrca: ['A', 'B'], tips: 2, mark: 'band', label: 'clade I' },
  ])
  const bracket = makeModel([
    { mrca: ['A', 'B'], tips: 2, mark: 'bracket', label: 'clade I' },
  ])
  expect(highlight.cladeGutterWidth).toBeCloseTo(
    bracket.cladeGutterWidth - bracketBarWidth - bracketGap,
  )
})

test('a label too long for the gutter is capped', () => {
  const model = makeModel([
    {
      mrca: ['A', 'B'],
      tips: 2,
      mark: 'bracket',
      label: 'a clade name nobody would fit beside a tree',
    },
  ])
  expect(model.cladeGutterWidth).toBe(maxCladeGutterWidth)
})

test('a collapse op collapses the clade at load', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  expect(model.collapsed).toEqual(['node-0-0-1'])
  expect(model.rowNames).toEqual(['node-0-0-1', 'C', 'D'])
})

test('a collapse op waits for a tree filehandle that lands after the MSA', async () => {
  const model = MSAModelF().create({
    id: 'clades-filehandle-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    msaFilehandle: { locationType: 'UriLocation', uri: 'aln.fa' },
    treeFilehandle: { locationType: 'UriLocation', uri: 'tree.nh' },
    clades: [{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }],
  })
  model.setWidth(800)
  inFlight.get('aln.fa')!(msa)
  await flush()
  expect(model.dataInitialized).toBe(true)
  expect(model.collapsed).toEqual([])

  inFlight.get('tree.nh')!(tree)
  await flush()
  expect(model.collapsed).toEqual(['node-0-0-1'])
  expect(model.rowNames).toEqual(['node-0-0-1', 'C', 'D'])
})

test('a collapse op waits for a tree filehandle set after the alignment loaded', async () => {
  const model = MSAModelF().create({
    id: 'clades-late-tree-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa },
    clades: [{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }],
  })
  model.setWidth(800)
  expect(model.cladesSeeded).toBe(false)
  model.setTreeFilehandle({ locationType: 'UriLocation', uri: 'late.nh' })
  await flush()
  inFlight.get('late.nh')!(tree)
  await flush()
  expect(model.collapsed).toEqual(['node-0-0-1'])
})

test('a collapse seeded at load rebuilds the raster tile cache', () => {
  // `leaves` is one of the rasterKeys (msaRaster.ts), so the tiles built for
  // four rows are dropped for the three the collapse leaves
  const plain = makeModel([])
  const collapsed = makeModel([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  expect(plain.leaves).toHaveLength(4)
  expect(collapsed.leaves).toHaveLength(3)
})

test('expanding a seeded clade sticks until the next load', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  model.toggleCollapsed('node-0-0-1')
  expect(model.collapsed).toEqual([])
  expect(model.rowNames).toEqual(['A', 'B', 'C', 'D'])
})

test('a clade the reader expanded stays expanded in a restored snapshot', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  model.toggleCollapsed('node-0-0-1')
  const restored = MSAModelF().create(getSnapshot(model))
  expect(restored.collapsed).toEqual([])
})

test('a replaced tree takes the collapse op again', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  model.replaceTree(tree)
  expect(model.collapsed).toEqual(['node-0-0-1'])
})

test('clades set after load seed their collapse', () => {
  const model = makeModel([])
  model.setClades([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  expect(model.collapsed).toEqual(['node-0-0-1'])
  model.setClades([{ mrca: ['C', 'D'], tips: 2, op: 'focus' }])
  expect(model.showOnly).toBe('node-0-1-1')
})

test('clades seed again after reset and a new load', () => {
  const model = makeModel([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  model.reset()
  model.setClades([{ mrca: ['A', 'B'], tips: 2, op: 'collapse' }])
  model.setData({ msa, tree })
  expect(model.collapsed).toEqual(['node-0-0-1'])
})

test('a focus op opens on the clade', () => {
  const model = makeModel([{ mrca: ['C', 'D'], tips: 2, op: 'focus' }])
  expect(model.showOnly).toBe('node-0-1-1')
  expect(model.rowNames).toEqual(['C', 'D'])
})

test('a range record cannot collapse or focus, so its op is dropped and named', () => {
  const model = makeModel([
    { range: ['A', 'B'], tips: 2, op: 'collapse' },
    { range: ['C', 'D'], tips: 2, op: 'focus', mark: 'band' },
  ])
  expect(model.resolvedClades).toEqual([
    { rows: [2, 3], mark: 'band', color: defaultFill },
  ])
  expect(model.collapsed).toEqual([])
  expect(model.showOnly).toBeUndefined()
  expect(model.dataWarnings).toEqual([
    'clades[0]: op needs mrca, so a range record takes only a mark',
    'clades[1]: op needs mrca, so a range record takes only a mark',
  ])
})

test('a record carrying a mark and an op draws the mark over the clade the op changes', () => {
  const model = makeModel([
    { mrca: ['A', 'B'], tips: 2, op: 'collapse', mark: 'bracket', label: 'I' },
  ])
  expect(model.collapsed).toEqual(['node-0-0-1'])
  expect(model.resolvedClades).toEqual([
    {
      rows: [0, 0],
      mark: 'bracket',
      op: 'collapse',
      color: defaultFill,
      label: 'I',
      nodeId: 'node-0-0-1',
    },
  ])
  expect(model.cladeGutterWidth).toBeGreaterThan(0)
})

test('an op record draws nothing over the clade', () => {
  const model = makeModel([{ mrca: ['C', 'D'], tips: 2, op: 'rotate' }])
  expect(model.rotated).toEqual(['node-0-1-1'])
  expect(model.cladeGutterWidth).toBe(0)
  expect(model.treeOverviewClades).toEqual([])
})

test('the bracket gutter holds still across a zoom and a focus', () => {
  const model = makeModel([
    { mrca: ['A', 'B'], tips: 2, mark: 'bracket', label: 'clade I' },
  ])
  const gutter = model.cladeGutterWidth
  const area = model.effectiveTreeAreaWidth
  for (const rowHeight of [10, 30, 16]) {
    model.setRowHeight(rowHeight)
    expect(model.cladeGutterWidth).toBe(gutter)
    expect(model.effectiveTreeAreaWidth).toBe(area)
  }
  model.setShowOnly(
    model.leaves.find(l => l.data.name === 'C')!.parent!.data.id,
  )
  expect(model.cladeGutterWidth).toBe(gutter)
  expect(model.effectiveTreeAreaWidth).toBe(area)
})

test('a run of tips keeps its mark on the rows left by a hidden row or a focus', () => {
  const model = makeModel([
    { range: ['B', 'D'], tips: 3, mark: 'band' },
    { range: ['A', 'D'], tips: 3, mark: 'band' },
  ])
  const rows = () => model.resolvedClades.map(c => c.rows)
  const tip = (name: string) =>
    model.leaves.find(l => l.data.name === name)!.data.id
  expect(rows()).toEqual([[1, 3]])
  model.setOverviewShown(true)
  model.toggleCollapsed(tip('C'))
  expect(rows()).toEqual([[1, 2]])
  expect(model.treeOverviewClades.map(c => c.rows)).toEqual([[1, 2]])
  model.toggleCollapsed(tip('B'))
  expect(rows()).toEqual([[1, 1]])
  model.toggleCollapsed(tip('D'))
  expect(rows()).toEqual([])
  model.showHiddenRows()
  model.setShowOnly(
    model.leaves.find(l => l.data.name === 'C')!.parent!.data.id,
  )
  expect(rows()).toEqual([[0, 1]])
})

test('a facet band keeps its bracket when one of its rows is hidden', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa,
      treeMetadata: JSON.stringify({
        A: { host: 'x' },
        B: { host: 'x' },
        C: { host: 'x' },
        D: { host: 'y' },
      }),
    },
    facet: { field: 'host' },
  })
  model.setWidth(800)
  const bands = () => model.resolvedClades.map(c => [c.label, c.rows])
  model.toggleCollapsed(model.leaves[0]!.data.id)
  expect(bands()).toEqual([
    ['x', [0, 1]],
    ['y', [2, 2]],
  ])
})

test('a run of tips keeps its mark when rows.filter drops a row inside it', () => {
  for (const treeText of ['', tree]) {
    for (const tips of [4, 3]) {
      const model = MSAModelF().create({
        type: 'MsaView',
        msaFormat: 'fasta',
        data: {
          msa,
          tree: treeText,
          treeMetadata: JSON.stringify({ B: { drop: 'yes' } }),
        },
        clades: [{ range: ['A', 'D'], tips, mark: 'bracket' }],
        rows: { filter: [{ field: 'drop', valid: false }] },
      })
      model.setWidth(800)
      expect(model.rowNames).toEqual(['A', 'C', 'D'])
      expect(model.resolvedClades.map(c => c.rows)).toEqual([[0, 2]])
    }
  }
})
