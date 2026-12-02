import { getSnapshot, types } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import { defaultColWidth, defaultRowHeight } from './constants.ts'
import MSAModelF from './model.ts'

import type { Residues } from './residues.ts'

const msa = '>a\nACGT\n>b\nACGA\n'

const Hosted = MSAModelF({
  defaults: { colWidth: 5, rowHeight: 12, labelsAlignRight: true },
})

test('a host default is the value and stays out of the snapshot', () => {
  const model = Hosted.create({ type: 'MsaView', data: { msa } })
  expect(model.colWidth).toBe(5)
  expect(model.rowHeight).toBe(12)
  expect(model.labelsAlignRight).toBe(true)
  const snap = getSnapshot(model)
  expect(snap.colWidth).toBeUndefined()
  expect(snap.rowHeight).toBeUndefined()
  expect(snap.labelsAlignRight).toBeUndefined()
})

test("the library's own default is a choice under a host's, and travels", () => {
  const model = Hosted.create({ type: 'MsaView', data: { msa } })
  model.setColWidth(defaultColWidth)
  model.setRowHeight(defaultRowHeight)
  model.setLabelsAlignRight(false)
  const snap = getSnapshot(model)
  expect(snap).toMatchObject({
    colWidth: defaultColWidth,
    rowHeight: defaultRowHeight,
    labelsAlignRight: false,
  })

  const reopened = Hosted.create(snap)
  expect(reopened.colWidth).toBe(defaultColWidth)
  expect(reopened.rowHeight).toBe(defaultRowHeight)
  expect(reopened.labelsAlignRight).toBe(false)
})

test('the property types carry the host default', () => {
  expect(Hosted.properties.rowHeight.getDefaultInstanceOrSnapshot()).toBe(12)
  expect(MSAModelF().properties.rowHeight.getDefaultInstanceOrSnapshot()).toBe(
    defaultRowHeight,
  )
})

test('a zoom reset returns to the host default', () => {
  const model = Hosted.create({
    type: 'MsaView',
    data: { msa },
    colWidth: 30,
    rowHeight: 30,
  })
  model.resetZoom()
  expect(model.colWidth).toBe(5)
  expect(model.rowHeight).toBe(12)
})

test("the library's residues default leaves encoding out", () => {
  const model = MSAModelF().create({ type: 'MsaView', data: { msa } })
  expect(model.residues).toEqual({})
  expect(model.resolvedResidues).toMatchObject({
    fill: { field: 'feature', scheme: 'maeditor' },
    color: undefined,
  })
  model.setResidues({})
  expect(getSnapshot(model).residues).toBeUndefined()
})

const dna: Residues = {
  encoding: { fill: { field: 'letter', scale: { scheme: 'jbrowse_dna' } } },
}

const DnaHost = types.compose(
  'TView',
  MSAModelF({ defaults: { residues: dna } }),
  types.model({ type: types.literal('TView') }),
)

test('a host residues default colors an unset view', () => {
  const model = DnaHost.create({ type: 'TView', data: { msa } })
  expect(model.residues).toEqual(dna)
  expect(model.resolvedResidues).toMatchObject({
    fill: { field: 'letter', scheme: 'jbrowse_dna' },
  })
  expect(getSnapshot(model).residues).toBeUndefined()
})

test("handing the cells to the marks under a host's default keeps the host's scheme, and travels", () => {
  const model = DnaHost.create({ type: 'TView', data: { msa } })
  model.setCellsFilledBy('marks')
  expect(getSnapshot(model).residues).toEqual({
    encoding: { fill: { field: 'feature' } },
  })

  const reopened = DnaHost.create({
    type: 'TView',
    data: { msa },
    residues: getSnapshot(model).residues,
  })
  expect(reopened.resolvedResidues).toMatchObject({
    fill: { field: 'feature', scheme: 'jbrowse_dna' },
  })
})

test('handing the cells back to the residues under a host default writes the default fill', () => {
  const model = DnaHost.create({ type: 'TView', data: { msa } })
  model.setCellsFilledBy('none')
  expect(model.residues).toEqual({
    encoding: { color: { field: 'letter' } },
  })
  expect(model.resolvedResidues.color?.scheme).toBe('jbrowse_dna')
  model.setCellsFilledBy('residues')
  expect(getSnapshot(model).residues).toBeUndefined()
})

const Ruled = MSAModelF({
  defaults: { tracks: { 'position-ruler': { show: true } } },
})

const shown = (model: { shownTracks: { model: { id: string } }[] }) =>
  model.shownTracks.map(t => t.model.id)

test('a host turns on a track the library starts off, and the snapshot says nothing', () => {
  const model = Ruled.create({ type: 'MsaView', data: { msa } })
  expect(shown(model)).toContain('position-ruler')
  expect(shown(model)).not.toContain('sequence-logo')
  expect(getSnapshot(model).tracks).toBeUndefined()
})

test('turning off a track the host starts on is a choice, and turning it back on is not', () => {
  const model = Ruled.create({ type: 'MsaView', data: { msa } })
  model.toggleTrack('position-ruler')
  expect(shown(model)).not.toContain('position-ruler')
  expect(getSnapshot(model).tracks).toEqual({
    'position-ruler': { show: false },
  })
  expect(shown(Ruled.create(getSnapshot(model)))).not.toContain(
    'position-ruler',
  )
  model.toggleTrack('position-ruler')
  expect(getSnapshot(model).tracks).toBeUndefined()
})
