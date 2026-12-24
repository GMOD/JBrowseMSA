// @vitest-environment jsdom
//
// Collapsing a clade hides rows from display only; row lookups, residue
// mappings and neighbor joining still see them.
import { expect, test } from 'vitest'

import { spanRows } from './components/msa/drawFeatureSpans.ts'
import MSAModelF from './model.ts'

const msa = '>a\nMKAANSE\n>b\nMKA-NSE\n>c\nMKWWNSE\n>d\nMKWWNQE\n>e\nMKWWNQQ'
const tree = '((a:1,b:2):1,((c:1,d:3):1,e:1):1);'

function makeModel(extra: Record<string, unknown> = {}) {
  const model = MSAModelF().create({
    id: 'collapsed-rows-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa, tree },
    ...extra,
  })
  model.setWidth(800)
  return model
}

function collapseFirstClade(model: ReturnType<typeof makeModel>) {
  const clade = model.leaves.find(l => l.data.name === 'a')!.parent!
  model.toggleCollapsed(clade.data.id)
  expect(model.rowNames).not.toContain('a')
  return clade.data.id
}

test('ragged rows score conservation as their padded form does', () => {
  const conservation = (data: string) => {
    const model = MSAModelF().create({
      type: 'MsaView',
      msaFormat: 'fasta',
      data: { msa: data },
    })
    model.setWidth(800)
    return model.conservation
  }
  expect(conservation('>a\nAAAA\n>b\nAA')).toEqual(
    conservation('>a\nAAAA\n>b\nAA--'),
  )
})

test('hiding gaps scans the full width when a collapsed clade holds the longest rows', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa: '>a\nMKAANSE\n>b\nMKAANSE\n>c\nMKWWN\n>d\nMKWWN',
      tree: '((a,b),(c,d));',
    },
    hideGaps: true,
  })
  model.setWidth(800)
  collapseFirstClade(model)
  expect(model.blanks).toEqual([5, 6])
  expect(model.numColumns).toBe(5)
  expect(model.colStats.numColumns).toBe(5)
})

test('focusing a clade hides the columns all gaps within it', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa: '>a\nMKAANSE\n>b\nMKAANSE\n>c\nMK--NSE\n>d\nMK--NSE',
      tree: '((a,b),(c,d));',
    },
    hideGaps: true,
  })
  model.setWidth(800)
  expect(model.blanks).toEqual([])
  model.setShowOnly(model.root.children![1]!.data.id)
  expect(model.rowNames).toEqual(['c', 'd'])
  expect(model.blanks).toEqual([2, 3])
})

test('a hidden row still has a sequence and coordinates', () => {
  const model = makeModel()
  const col = model.seqPosToGlobalCol('a', 3)
  collapseFirstClade(model)
  expect(model.rowMap.get('a')).toBe('MKAANSE')
  expect(model.seqPosToGlobalCol('a', 3)).toBe(col)
})

test('a hidden row keeps its residue mapping', () => {
  const model = makeModel({
    residueMappings: [
      {
        row: 'a',
        accession: 'P1',
        structure: { id: '1ABC', kind: 'experimental', asymId: 'A' },
        segments: [{ rowStart: 1, rowEnd: 7, structStart: 1, structEnd: 7 }],
      },
    ],
  })
  expect(model.residueMappingProblems).toEqual([])
  const residue = model.structureResidue('a', 2)
  expect(residue?.position).toBe(2)

  collapseFirstClade(model)

  expect(model.residueMappingProblems).toEqual([])
  expect(model.structureResidue('a', 2)?.position).toBe(2)
})

test('neighbor joining builds from the whole alignment', () => {
  const model = makeModel()
  const id = collapseFirstClade(model)

  model.calculateNeighborJoiningTreeFromMSA()

  expect(model.rowNames.toSorted()).toEqual(['a', 'b', 'c', 'd', 'e'])
  // the old tree's collapsed ids do not apply to the new tree
  expect([...model.collapsed]).toEqual([])
  expect(id).toBeTruthy()
})

test('switching alignments drops what named the old one', () => {
  const stockholm = `# STOCKHOLM 1.0
#=GF DE First
a MKAANSE
b MKA-NSE
//
# STOCKHOLM 1.0
#=GF DE Second
x MKWWNSE
y MKWWNQE
//
`
  const model = MSAModelF().create({
    id: 'multi-alignment-test',
    type: 'MsaView',
    data: { msa: stockholm },
  })
  model.setWidth(800)
  model.toggleCollapsed(model.leaves[0]!.parent!.data.id)
  model.drawRelativeTo('a')
  model.setSelection({ start: 3, end: 5, rows: ['a'] })
  model.setTrimToSelection(true)
  model.setMouseClickPos(1, 1)
  model.setMousePos(1, 1)
  model.setScrollY(-10)

  model.setCurrentAlignment(1)

  expect([...model.collapsed]).toEqual([])
  expect(model.showOnly).toBeUndefined()
  expect(model.relativeTo).toBeUndefined()
  expect(model.selection).toBeUndefined()
  expect(model.numColumns).toBe(7)
  expect([model.clickedCell, model.hoveredCell]).toEqual([undefined, undefined])
  expect(model.scrollY).toBe(0)
  expect(model.rowNames.toSorted()).toEqual(['x', 'y'])
})

test('a collapsed clade takes no part of the row named as its support value is', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa: '>1\nAAAA\n>2\nCCCC\n>3\nDDDD\n>95\nWWWW',
      tree: '(((1:1,2:1)95:1,3:1)80:1,95:1);',
      gff: '95\t.\tdomain\t1\t3\t.\t+\t.\tName=d1',
    },
  })
  model.setWidth(800)
  const clade = model.leaves.find(l => l.data.name === '1')!.parent!.data.id
  model.toggleCollapsed(clade)
  expect(model.rowSequences).toEqual([
    ['3', 'DDDD'],
    ['95', 'WWWW'],
  ])
  const cladeRow = model.leaves.findIndex(l => l.data.id === clade)
  const tipRow = model.leaves.findIndex(
    l => l.data.name === '95' && l.data.id !== clade,
  )
  expect(model.rowNamesSet.get('95')).toBe(tipRow)
  expect(model.cellAt(0, tipRow).letter).toBe('W')
  expect(model.cellAt(0, cladeRow)).toEqual({ column: 1, row: '95' })
  model.setMousePos(0, cladeRow)
  expect(model.mouseOverDomains).toEqual([])
  model.setMousePos(0, tipRow)
  expect(model.mouseOverDomains).toHaveLength(1)
  model.selectBlock({ col: 0 }, { col: 1 })
  expect(model.selectionFasta).toBe('>3\nDD\n>95\nWW\n')
  expect(
    spanRows(
      model.leaves.filter(l => model.drawsNamedRow(l)),
      model.domainBands,
    ).map(({ y }) => Math.floor(y / model.rowHeight)),
  ).toEqual([tipRow])
})

test('a collapsed clade draws the ancestral sequence its label names', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    relativeTo: 'Node2',
    data: {
      msa: '>a\nMKAA\n>b\nMKAC\n>c\nWWWW\n>Node2\nMKAY',
      tree: '((a:1,b:1)Node2:1,c:1)Node1;',
    },
  })
  model.setWidth(800)
  model.toggleCollapsed(
    model.leaves.find(l => l.data.name === 'a')!.parent!.data.id,
  )
  const row = model.rowNames.indexOf('Node2')
  expect(model.rowSequences).toContainEqual(['Node2', 'MKAY'])
  expect(model.referenceRowIndex).toBe(row)
  expect(model.cellAt(3, row)).toEqual({
    column: 4,
    row: 'Node2',
    residue: 4,
    letter: 'Y',
  })
})
