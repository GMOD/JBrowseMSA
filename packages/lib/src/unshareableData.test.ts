// A file opened from disk or pasted in becomes inline text, and the snapshot
// drops an inline document past maxInlineSnapshotBytes. `unshareableData`
// reports what was dropped.
import { getSnapshot, types } from '@jbrowse/mobx-state-tree'
import { expect, test, vi } from 'vitest'

import { maxInlineSnapshotBytes } from './constants.ts'
import stateModelFactory from './model.ts'

import type { MsaViewModel } from './model.ts'

const MsaView = stateModelFactory()

function fasta(rows: number) {
  return Array.from(
    { length: rows },
    (_, i) => `>seq${i}\n${'ACDEFGHIKL'.repeat(20)}`,
  ).join('\n')
}

const bigMsa = fasta(400)
const smallMsa = fasta(2)

function snapshotOf(model: MsaViewModel) {
  return JSON.parse(JSON.stringify(getSnapshot(model))) as {
    data?: { msa?: string; tree?: string; gff?: string }
  }
}

test('a small pasted alignment travels in the snapshot and is not flagged', () => {
  expect(smallMsa.length).toBeLessThan(maxInlineSnapshotBytes)
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
  })
  expect(model.unshareableData).toEqual([])
  expect(snapshotOf(model).data?.msa).toBe(smallMsa)
})

test('a large pasted alignment renders but leaves the snapshot, and says so', () => {
  expect(bigMsa.length).toBeGreaterThan(maxInlineSnapshotBytes)
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: bigMsa },
  })
  expect(model.rowSequences.length).toBe(400)
  expect(snapshotOf(model).data?.msa).toBeUndefined()
  expect(model.unshareableData).toEqual([
    { what: 'alignment', bytes: bigMsa.length },
  ])
})

test('the same alignment behind a URL is shareable at any size', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    msaFilehandle: { locationType: 'UriLocation', uri: 'http://x/aln.fa' },
  })
  model.data.setMSA(bigMsa)
  expect(model.rowSequences.length).toBe(400)
  // the text is dropped, but the filehandle that refetches it is not
  expect(snapshotOf(model).data?.msa).toBeUndefined()
  expect(model.unshareableData).toEqual([])
})

test('every oversized document is named, largest first', () => {
  const bigTree = `(${Array.from({ length: 6000 }, (_, i) => `leaf${i}:0.1`).join(',')});`
  expect(bigTree.length).toBeGreaterThan(maxInlineSnapshotBytes)
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: bigMsa, tree: bigTree },
  })
  expect(model.unshareableData.map(d => d.what)).toEqual(
    bigMsa.length > bigTree.length
      ? ['alignment', 'tree']
      : ['tree', 'alignment'],
  )
})

test('a gff keeps its text, so annotations are not lost with the filehandle', () => {
  const gff =
    '##gff-version 3\nseq0\tPfam\tprotein_match\t1\t20\t.\t.\t.\tName=PF00069'
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
  })
  model.setGFF(gff)
  expect(model.data.gff).toBe(gff)
  expect(snapshotOf(model).data?.gff).toBe(gff)
  expect(model.unshareableData).toEqual([])
})

test('a tree that replaces one from a URL travels in the snapshot', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
    treeFilehandle: { locationType: 'UriLocation', uri: 'http://x/t.nh' },
  })
  model.replaceTree('(seq0:1,seq1:1);')
  expect(model.treeFilehandle).toBeUndefined()
  expect(snapshotOf(model).data?.tree).toBe('(seq0:1,seq1:1);')
})

test('a data track too large for the snapshot is reported, not dropped in silence', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
  })
  model.setColumnTracks([
    {
      id: 'big',
      name: 'Big',
      mark: 'bar',
      values: Array.from({ length: maxInlineSnapshotBytes }, () => 1),
    },
  ])

  expect(model.unshareableData.map(d => d.what)).toEqual(['data tracks'])
  expect(
    (getSnapshot(model) as { columnTracks?: unknown[] }).columnTracks,
  ).toBeUndefined()
})

test('a snapshot measures each data track once, however often it is taken', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
  })
  const values = Array.from({ length: 100 }, () => 1)
  model.setColumnTracks([{ id: 'small', name: 'Small', mark: 'bar', values }])
  const stringify = vi.spyOn(JSON, 'stringify')
  try {
    getSnapshot(model)
    model.setRowHeight(model.rowHeight + 1)
    getSnapshot(model)
    model.setRowHeight(model.rowHeight + 1)
    getSnapshot(model)
    expect(
      stringify.mock.calls.filter(([v]) => v === model.columnTracks[0]),
    ).toHaveLength(1)
  } finally {
    stringify.mockRestore()
  }
})

test('a host that restores the data itself silences the warning', () => {
  const model = MsaView.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: bigMsa },
  })
  expect(model.unshareableData.map(d => d.what)).toEqual(['alignment'])

  model.setHostCarriesData(true)
  expect(model.unshareableData).toEqual([])
})

test('a host can override the question per view, not just answer it once', () => {
  // in jbrowse-plugin-msaview a view opened at an indexed location refetches
  // from a URL, while one backed by a browser-local store is absent from a
  // pasted link, so a composed model decides per view
  const Composed = stateModelFactory()
    .props({ refetchable: types.optional(types.boolean, false) })
    .views(self => ({
      get hostRestoresData() {
        return self.refetchable
      },
    }))

  const refetchable = Composed.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: bigMsa },
    refetchable: true,
  })
  expect(refetchable.unshareableData).toEqual([])

  const local = Composed.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: bigMsa },
  })
  expect(local.unshareableData.map(d => d.what)).toEqual(['alignment'])
})

test('the factory limit is the one the warning measures against', () => {
  const NoInline = stateModelFactory({ maxInlineSnapshotBytes: 0 })
  const model = NoInline.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
  })
  expect(snapshotOf(model).data?.msa).toBeUndefined()
  expect(model.unshareableData).toEqual([
    { what: 'alignment', bytes: smallMsa.length },
  ])

  const Roomy = stateModelFactory({ maxInlineSnapshotBytes: bigMsa.length })
  const roomy = Roomy.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: bigMsa },
  })
  expect(snapshotOf(roomy).data?.msa).toBe(bigMsa)
  expect(roomy.unshareableData).toEqual([])
})

test('a host that keeps nothing inline and rebuilds it declares so', () => {
  // jbrowse-plugin-tview drops every document from the snapshot and rebuilds
  // the alignment from its `init` property on load
  const Rebuilt = stateModelFactory({ maxInlineSnapshotBytes: 0 })
    .props({ init: types.frozen<{ loc: string } | undefined>() })
    .views(self => ({
      get hostRestoresData() {
        return self.init !== undefined
      },
    }))
  const model = Rebuilt.create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: smallMsa },
    init: { loc: 'chr1:1-100' },
  })
  expect(snapshotOf(model).data?.msa).toBeUndefined()
  expect(model.unshareableData).toEqual([])
})
