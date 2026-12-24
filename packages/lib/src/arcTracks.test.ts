import { expect, test } from 'vitest'

import stateModelFactory, { defaultTrackHeights } from './model.ts'

import type { ColumnTrackSpec } from './types.ts'

const MsaView = stateModelFactory()

// s1 has a gap at column 1 and s2 a gap at column 3, and every row is gapped at
// column 5, so hiding gappy columns drops that one
const msa = '>s1\nA-CDE-F\n>s2\nAB-DE-F\n>s3\nABCDE-F\n'

function makeModel(columnTracks: ColumnTrackSpec[]) {
  return MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa },
    hideGaps: false,
    columnTracks,
  })
}

// a hairpin plus a pseudoknot crossing out of it, the RF00507 shape
const stockholm = `# STOCKHOLM 1.0
s1 GGGAAACCCUUU
s2 GGGAAACCCUUU
#=GC SS_cons <<<AAA>>>aaa
//
`

test('column-indexed arcs are 1-based and inclusive', () => {
  const model = makeModel([
    { id: 'a', name: 'A', mark: 'link', arcs: [{ start: 1, end: 7 }] },
  ])
  expect(model.columnTrackContent.get('a')?.arcs).toEqual([
    { start: 0, end: 6, given: { start: 1, end: 7 } },
  ])
})

test('row-indexed arcs land on that row s residues', () => {
  const model = makeModel([
    {
      id: 'a',
      name: 'A',
      mark: 'link',
      arcs: [{ start: 1, end: 3, color: 'red', name: 'A-D' }],
      row: 's1',
    },
  ])
  // residues 1 and 3 of s1 (A and D) sit at global columns 0 and 3, and the
  // arc keeps the residues it was given for its tooltip
  expect(model.columnTrackContent.get('a')?.arcs).toEqual([
    {
      start: 0,
      end: 3,
      color: 'red',
      name: 'A-D',
      given: { start: 1, end: 3 },
    },
  ])
})

test('a reversed or degenerate pair is normalized or dropped', () => {
  const model = makeModel([
    {
      id: 'a',
      name: 'A',
      mark: 'link',
      arcs: [
        { start: 5, end: 2 },
        { start: 3, end: 3 },
        { start: 1, end: 99 },
      ],
    },
  ])
  expect(model.columnTrackContent.get('a')?.arcs).toEqual([
    { start: 1, end: 4, given: { start: 2, end: 5 } },
  ])
})

test('hiding gappy columns collapses an arc rather than dropping it', () => {
  const model = makeModel([
    { id: 'a', name: 'A', mark: 'link', arcs: [{ start: 1, end: 6 }] },
  ])
  model.setHideGaps(true)
  model.setAllowedGappyness(99)
  expect(model.blanks).toEqual([5])
  // column 6 (0-based 5) is the hidden one, and its arc still draws, anchored
  // where that column collapsed to
  expect(model.columnTrackContent.get('a')?.arcs).toEqual([
    { start: 0, end: 5, given: { start: 1, end: 6 } },
  ])
})

test('a link track joins the track list with its own height and color', () => {
  const model = makeModel([
    {
      id: 'a',
      name: 'Contacts',
      mark: 'link',
      arcs: [{ start: 1, end: 4 }],
      encoding: { color: { value: 'red' } },
    },
  ])
  const track = model.allTracks.find(t => t.model.id === 'a')!.model
  expect(track.arcColor).toBe('red')
  expect(track.height).toBe(defaultTrackHeights.link)
  expect(track.arcs).toHaveLength(1)
})

test('SS_cons becomes a base-pair track, pseudoknots in their own color', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'stockholm',
    data: { msa: stockholm },
  })
  const arcs = model.secondaryStructureArcs!
  expect(arcs).toHaveLength(6)
  // the three nested pairs of the hairpin, then the three knot pairs
  expect(arcs.filter(a => a.color === arcs[0]!.color)).toHaveLength(3)
  expect(arcs.map(a => [a.start, a.end])).toEqual([
    [0, 8],
    [1, 7],
    [2, 6],
    [3, 11],
    [4, 10],
    [5, 9],
  ])
  expect(arcs[0]!.color).not.toBe(arcs[3]!.color)
  expect(model.allTracks.map(t => t.model.id)).toContain('base-pairs')
})

test('an alignment with no SS_cons has no base-pair track', () => {
  const model = makeModel([])
  expect(model.secondaryStructureArcs).toBeUndefined()
  expect(model.allTracks.map(t => t.model.id)).not.toContain('base-pairs')
})

test('a base pair keeps its partner when the gappy columns hide one end', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'stockholm',
    data: {
      msa: `# STOCKHOLM 1.0
a  A-GTAC
b  A-GTAC
c  ACGTAC
#=GC SS_cons <<..>>
//
`,
      tree: '((a:1,b:1)ab:1,c:1);',
    },
    hideGaps: true,
  })
  const ab = model.leaves.find(l => l.data.name === 'a')!.parent!.data.id
  model.setShowOnly(ab)
  expect(model.blanks).toEqual([1])
  expect(model.secondaryStructureArcs!.map(a => [a.start, a.end])).toEqual([
    [0, 4],
    [1, 3],
  ])
})

test('a base pair whose ends meet once its columns are hidden draws nothing', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'stockholm',
    data: {
      msa: `# STOCKHOLM 1.0
a  A---C
b  A---C
c  AGGGC
#=GC SS_cons .<.>.
//
`,
      tree: '((a:1,b:1)ab:1,c:1);',
    },
    hideGaps: true,
  })
  const ab = model.leaves.find(l => l.data.name === 'a')!.parent!.data.id
  model.setShowOnly(ab)
  expect(model.blanks).toEqual([1, 2, 3])
  expect(model.secondaryStructureArcs).toEqual([])
})

test('an arc or a base pair ending past the last visible column draws nothing', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'stockholm',
    data: {
      msa: `# STOCKHOLM 1.0
a  ACGTAC
b  ACGTAC
#=GC SS_cons <<..>>
//
`,
    },
    selection: { start: 1, end: 5 },
    trimToSelection: true,
    columnTracks: [
      {
        id: 'contacts',
        name: 'contacts',
        mark: 'link',
        arcs: [
          { start: 1, end: 6 },
          { start: 2, end: 5 },
        ],
      },
    ],
  })
  expect(model.numColumns).toBe(5)
  const ends = (arcs: { start: number; end: number }[] | undefined) =>
    arcs?.map(a => [a.start, a.end])
  expect(ends(model.secondaryStructureArcs)).toEqual([[1, 4]])
  expect(ends(model.columnTrackContent.get('contacts')?.arcs)).toEqual([[1, 4]])
})
