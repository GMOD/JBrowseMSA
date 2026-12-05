import { applySnapshot, getSnapshot, types } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import stateModelFactory, { defaultTrackHeights } from './model.ts'
import { loadJsonSnapshot } from './svgTestUtil.ts'

const MsaView = stateModelFactory()

test('a measured available height replaces height and stays out of the snapshot', () => {
  const model = MsaView.create({ type: 'MsaView' })
  model.setWidth(1000)
  const areaAt550 = model.msaAreaHeight
  model.setAvailableHeight(900)
  expect(model.effectiveHeight).toBe(900)
  expect(model.msaAreaHeight).toBe(areaAt550 + 350)
  expect(getSnapshot(model).height).toBeUndefined()
})

test('default view produces a minimal snapshot (defaults stripped)', () => {
  const model = MsaView.create({ type: 'MsaView' })
  const snap = getSnapshot(model)
  // only the always-present keys remain; every defaulted scalar/collection is gone
  expect(snap.colWidth).toBeUndefined()
  expect(snap.rowHeight).toBeUndefined()
  expect(snap.showDomains).toBeUndefined()
  expect(snap.residues).toBeUndefined()
  expect(snap.branches).toBeUndefined()
  expect(snap.treeAreaWidth).toBeUndefined()
  expect(snap.collapsed).toBeUndefined()
  expect(snap.tracks).toBeUndefined()
  expect(snap.type).toBe('MsaView')
  // no empty document strings either, which every shared URL used to carry
  expect(JSON.stringify(snap.data)).toBe('{}')
})

test('a default view writes only its id, type and data, as keys', () => {
  const model = MsaView.create({ type: 'MsaView' })
  expect(Object.keys(getSnapshot(model)).toSorted()).toEqual([
    'data',
    'id',
    'type',
  ])
  expect(Object.keys(getSnapshot(model).data)).toEqual([])
})

test('a part set and then cleared leaves no key in the snapshot', () => {
  const model = MsaView.create({ type: 'MsaView' })
  model.setLabels({ show: false })
  model.setBranches({ show: false })
  model.setNodes({ show: false })
  model.setEncoding({ color: { value: 'red' } })
  model.setRowSort(['a'])
  model.setFacet('host')
  model.setMarks([])
  model.setOverviewShown(true)
  expect(Object.keys(getSnapshot(model))).toEqual(
    expect.arrayContaining([
      'labels',
      'branches',
      'nodes',
      'encoding',
      'rows',
      'facet',
      'marks',
      'overview',
    ]),
  )
  model.setLabels(undefined)
  model.setBranches(undefined)
  model.setNodes(undefined)
  model.setEncoding(undefined)
  model.setRowSort(undefined)
  model.setFacet(undefined)
  model.setMarks(undefined)
  model.setOverviewShown(false)
  expect(Object.keys(getSnapshot(model)).toSorted()).toEqual([
    'data',
    'id',
    'type',
  ])
})

test('a snapshot without the unset keys applies back to the same snapshot', () => {
  const model = MsaView.create({ type: 'MsaView', labels: { show: false } })
  const snapshot = getSnapshot(model)
  applySnapshot(model, snapshot)
  expect(getSnapshot(model)).toEqual(snapshot)
  model.setLabels(undefined)
  applySnapshot(model, snapshot)
  expect(model.labels).toEqual({ show: false })
})

test('a host composing the model writes no unset key either', () => {
  const Composed = types.compose(
    'Composed',
    stateModelFactory(),
    types.model({
      type: types.literal('Composed'),
      note: types.maybe(types.string),
    }),
  )
  const model = Composed.create({ type: 'Composed', labels: { show: false } })
  expect(Object.keys(getSnapshot(model)).toSorted()).toEqual([
    'data',
    'id',
    'labels',
    'type',
  ])
})

test('showing every track records only the ones off by default', () => {
  const model = MsaView.create({ type: 'MsaView' })
  model.setTracksShown(['conservation', 'sequence-logo'], true)
  expect(getSnapshot(model).tracks).toEqual({
    'sequence-logo': { show: true },
  })
  model.setTracksShown(['conservation', 'sequence-logo'], false)
  expect(getSnapshot(model).tracks).toEqual({ conservation: { show: false } })
})

test('a resized track travels in the snapshot, under its track id', () => {
  const model = MsaView.create({ type: 'MsaView' })
  model.setTrackHeight('conservation', 90)
  expect(getSnapshot(model).tracks).toEqual({ conservation: { height: 90 } })

  const reopened = MsaView.create(getSnapshot(model))
  expect(reopened.trackHeight('bar', 'conservation')).toBe(90)
  expect(reopened.trackHeight('bar', 'property-conservation')).toBe(
    defaultTrackHeights.bar,
  )
  expect(reopened.trackHeight('logo', 'sequence-logo')).toBe(
    defaultTrackHeights.logo,
  )
})

test('non-default values are retained in the snapshot', () => {
  const model = MsaView.create({ type: 'MsaView' })
  model.setColWidth(30)
  model.setResidueScale({ scheme: 'clustalx' })
  model.setBranchesShown(false)
  model.toggleCollapsed('nodeA')
  const snap = getSnapshot(model)
  expect(snap.colWidth).toBe(30)
  expect(snap.residues).toEqual({
    encoding: { fill: { scale: { scheme: 'clustalx' } } },
  })
  expect(snap.branches).toEqual({ show: false })
  expect(snap.collapsed).toEqual(['nodeA'])
})

test('setting a value back to its default strips it again', () => {
  const model = MsaView.create({ type: 'MsaView' })
  model.setColWidth(30)
  expect(getSnapshot(model).colWidth).toBe(30)
  model.setColWidth(12) // defaultColWidth
  expect(getSnapshot(model).colWidth).toBeUndefined()
})

test('inline data is stripped when a filehandle can refetch it', () => {
  const model = MsaView.create({
    type: 'MsaView',
    data: { msa: '>s1\nACGT', tree: '(a,b);' },
    msaFilehandle: {
      uri: 'http://example.com/x.fa',
      locationType: 'UriLocation',
    },
  })
  const snap = getSnapshot(model)
  // msa dropped (msaFilehandle present), tree kept (no treeFilehandle)
  expect(snap.data.msa).toBeUndefined()
  expect(snap.data.tree).toBe('(a,b);')
})

test('inline gff survives the snapshot when no gffFilehandle can refetch it', () => {
  const gff = 's1\tx\tprotein_match\t1\t3\t.\t.\t.\tName=PF1'
  const withInlineGff = MsaView.create({
    type: 'MsaView',
    data: { msa: '>s1\nACGT', gff },
  })
  expect(getSnapshot(withInlineGff).data.gff).toBe(gff)

  const withFilehandle = MsaView.create({
    type: 'MsaView',
    data: { msa: '>s1\nACGT', gff },
    gffFilehandle: {
      uri: 'http://example.com/x.gff',
      locationType: 'UriLocation',
    },
  })
  expect(getSnapshot(withFilehandle).data.gff).toBeUndefined()
})

// The legend floats over the top-right of the alignment, so collapsing it is a
// way of seeing the residues under it. As component state that choice was lost
// on every reload and could not be set by a session or a figure at all.
test('a collapsed legend survives into the snapshot as legend.show', () => {
  const model = MsaView.create({ type: 'MsaView' })
  expect(getSnapshot(model).legend).toBeUndefined()
  model.setLegendShown(false)
  expect(getSnapshot(model).legend).toEqual({ show: false })
  expect(MsaView.create(getSnapshot(model)).legendShown).toBe(false)
  model.setLegendShown(true)
  expect(getSnapshot(model).legend).toBeUndefined()
})

test('12.x showDomainLegend lifts into legend.show', () => {
  const model = loadJsonSnapshot({ showDomainLegend: false })
  expect(model.legendShown).toBe(false)
  expect(getSnapshot(model).legend).toEqual({ show: false })
  expect(model.liftedSpellings).toEqual([
    { from: 'showDomainLegend', to: 'legend.show' },
  ])
})

test('a track back at its default show leaves the map, and its height stays', () => {
  const model = MsaView.create({
    type: 'MsaView',
    columnTracks: [{ id: 't', name: 'T', mark: 'bar', values: [1] }],
  })
  model.toggleTrack('t')
  model.setTrackHeight('own:t', 60)
  expect(JSON.stringify(getSnapshot(model).tracks)).toBe(
    '{"t":{"show":false},"own:t":{"height":60}}',
  )
  model.toggleTrack('t')
  expect(JSON.stringify(getSnapshot(model).tracks)).toBe(
    '{"own:t":{"height":60}}',
  )
})
