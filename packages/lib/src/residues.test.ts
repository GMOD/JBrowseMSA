import { getSnapshot, types } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import { marksAtPosition } from './alignmentMarks.ts'
import colorSchemes from './colorSchemes.ts'
import {
  catalogedSchemeNames,
  colorSchemeMenuItems,
} from './components/header/colorSchemeMenuItems.ts'
import { colorSettingsItems } from './components/header/menuBarItems.ts'
import { tileColorFn } from './components/msa/tileColor.ts'
import MSAModelF from './model.ts'

import type { MenuItem } from '@jbrowse/core/ui/Menu'

const msa = '>a\nMKAK\n>b\nMRAK\n'
const protein = { data: { msa: '>a\nMWLE\n>b\nMWLD\n' } }
const gff = `##gff-version 3
a\tsrc\tDomain\t1\t3\t.\t.\t.\tID=d1;Name=Kinase;Ontology_term=IPR000001`

function makeModel(snapshot: Record<string, unknown> = {}) {
  return MSAModelF().create({ type: 'MsaView', data: { msa }, ...snapshot })
}

const red = '#d62728'
const blue = '#1f77b4'

test('a view writing no residues fills the cells through the default scheme', () => {
  const model = makeModel()
  expect(model.resolvedResidues).toEqual({
    fill: {
      field: 'feature',
      scheme: 'maeditor',
      letters: undefined,
      dynamic: undefined,
    },
    color: undefined,
  })
  expect(model.cellsFilledBy).toBe('residues')
  expect(tileColorFn(model, 'fill')(0, 'M')).toBe(colorSchemes.maeditor!.M)
  expect(JSON.stringify(getSnapshot(model))).not.toContain('residues')
})

test('a view writing no residues hands the cells to a mark drawing a feature', () => {
  const model = makeModel({ data: { msa, gff } })
  model.setWidth(800)
  expect(model.cellsFilledBy).toBe('marks')
  expect(model.domainUnderline).toBe(false)
})

test('requestedCellsFilledBy reads what setCellsFilledBy wrote, with no feature to draw', () => {
  const model = makeModel()
  expect(model.requestedCellsFilledBy).toBe('marks')
  expect(model.cellsFilledBy).toBe('residues')
  for (const by of ['residues', 'none', 'marks'] as const) {
    model.setCellsFilledBy(by)
    expect(model.requestedCellsFilledBy).toBe(by)
  }
  expect(model.cellsFilledBy).toBe('residues')
})

test('a fill writing no field reads feature, and a snapshot writes none', () => {
  const model = makeModel({
    data: { msa, gff },
    residues: { encoding: { fill: { scale: { scheme: 'clustal' } } } },
  })
  model.setWidth(800)
  expect(model.cellsFilledBy).toBe('marks')
  expect(model.resolvedResidues.fill).toMatchObject({
    field: 'feature',
    scheme: 'clustal',
  })
  model.setResidues({
    encoding: { fill: { field: 'feature', scale: { scheme: 'lesk' } } },
  })
  expect(getSnapshot(model).residues).toEqual({
    encoding: { fill: { scale: { scheme: 'lesk' } } },
  })
  model.setCellsFilledBy('none')
  expect(getSnapshot(model).residues).toEqual({
    encoding: { color: { scale: { scheme: 'lesk' } } },
  })
  model.setCellsFilledBy('residues')
  expect(getSnapshot(model).residues).toEqual({
    encoding: { fill: { field: 'letter', scale: { scheme: 'lesk' } } },
  })
})

test('the letters toggle writes letters alone, under a host default too', () => {
  const host = MSAModelF({
    defaults: {
      residues: {
        encoding: {
          fill: { field: 'letter', scale: { scheme: 'nucleotide' } },
        },
      },
    },
  })
  const model = host.create({ type: 'MsaView', data: { msa: '>a\nACGT' } })
  model.setLettersShown(false)
  expect(getSnapshot(model).residues).toEqual({ letters: { show: false } })
  expect(model.resolvedResidues.fill).toMatchObject({
    field: 'letter',
    scheme: 'nucleotide',
  })
})

test('a written fill keeps the cells under the marks, which draw as a bar', () => {
  const model = makeModel({
    data: { msa, gff },
    residues: { encoding: { fill: { field: 'letter' } } },
  })
  model.setWidth(800)
  expect(model.cellsFilledBy).toBe('residues')
  expect(model.domainUnderline).toBe(true)
})

test('a letter map travels in the snapshot and colors the letters it lists', () => {
  const model = makeModel()
  model.setResidueScale({ domain: ['K', 'R'], range: [blue, blue] })
  const snap = getSnapshot(model)
  expect(snap.residues).toEqual({
    encoding: { fill: { scale: { domain: ['K', 'R'], range: [blue, blue] } } },
  })

  const color = tileColorFn(makeModel(snap))
  expect(color(1, 'K')).toBe(blue)
  expect(color(1, 'R')).toBe(blue)
  expect(color(0, 'M')).toBeUndefined()
  expect(color(2, '-')).toBeUndefined()
})

test('a letter map keys its letters in either case, as the rows are drawn upper case', () => {
  const model = makeModel({
    residues: {
      encoding: {
        fill: { field: 'letter', scale: { domain: ['k'], range: [blue] } },
      },
    },
  })
  expect(model.columns.get('a')).toBe('MKAK')
  expect(tileColorFn(model)(1, 'K')).toBe(blue)
})

test('a letter map over a dynamic scheme name colors from the map', () => {
  const model = makeModel({
    residues: {
      encoding: {
        fill: {
          field: 'letter',
          scale: {
            scheme: 'clustalx_protein_dynamic',
            domain: ['A'],
            range: [red],
          },
        },
      },
    },
  })
  expect(model.resolvedResidues.fill?.dynamic).toBeUndefined()
  const color = tileColorFn(model)
  expect(color(2, 'A')).toBe(red)
  expect(color(1, 'K')).toBeUndefined()

  model.setResidueScale({ scheme: 'clustalx_protein_dynamic' })
  expect(model.resolvedResidues.fill?.dynamic).toBe('clustalx_protein_dynamic')
})

function checkedLabels(items: MenuItem[]) {
  return items
    .filter(item => 'checked' in item && item.checked)
    .map(item => 'label' in item && item.label)
}

function click(items: MenuItem[], label: string) {
  const item = items.find(i => 'label' in i && i.label === label)
  if (item && 'onClick' in item) {
    item.onClick()
  }
}

test('setResidueScale sets the scale alone, and a scheme picked in the menu also hands the cells back', () => {
  const model = makeModel({ data: { msa, gff } })
  model.setWidth(800)
  model.setResidueScale({ scheme: 'clustal' })
  expect(model.cellsFilledBy).toBe('marks')
  expect(model.resolvedResidues.fill?.scheme).toBe('clustal')
  expect(getSnapshot(model).residues).toEqual({
    encoding: { fill: { scale: { scheme: 'clustal' } } },
  })

  click(colorSchemeMenuItems(model), 'Percent identity')
  expect(model.cellsFilledBy).toBe('residues')
  expect(getSnapshot(model).residues).toEqual({
    encoding: {
      fill: { field: 'letter', scale: { scheme: 'percent_identity_dynamic' } },
    },
  })
})

test('the menu checks Custom while a letter map is set, and a named scheme clears it', () => {
  const model = makeModel({
    ...protein,
    residues: {
      encoding: {
        fill: { field: 'letter', scale: { domain: ['K'], range: [blue] } },
      },
    },
  })
  expect(checkedLabels(colorSchemeMenuItems(model))).toEqual(['Custom'])

  click(colorSchemeMenuItems(model), 'Clustal X')
  expect(model.resolvedResidues.fill?.letters).toBeUndefined()
  expect(getSnapshot(model).residues).toEqual({
    encoding: {
      fill: { field: 'letter', scale: { scheme: 'clustalx_protein' } },
    },
  })

  const after = colorSchemeMenuItems(model)
  expect(after.some(item => 'label' in item && item.label === 'Custom')).toBe(
    false,
  )
  expect(checkedLabels(after)).toEqual(['Clustal X'])
})

test('the menu edits the letters while they alone are colored', () => {
  const model = makeModel({
    ...protein,
    residues: {
      encoding: { color: { field: 'letter', scale: { scheme: 'lesk' } } },
    },
  })
  expect(checkedLabels(colorSchemeMenuItems(model))).toEqual(['Lesk'])
  click(colorSchemeMenuItems(model), 'Clustal X')
  expect(getSnapshot(model).residues).toEqual({
    encoding: { color: { scale: { scheme: 'clustalx_protein' } } },
  })
  expect(checkedLabels(colorSchemeMenuItems(model))).toEqual(['Clustal X'])
})

test('the menu names every scheme', () => {
  expect(catalogedSchemeNames.toSorted()).toEqual(
    Object.keys(colorSchemes).toSorted(),
  )
})

test('a protein alignment lists protein schemes, the rest under More schemes', () => {
  const items = colorSchemeMenuItems(makeModel(protein))
  const labels = items.map(item => 'label' in item && item.label)
  expect(labels).toContain('Clustal X')
  expect(labels).not.toContain('Rainbow')
  const more = items.find(
    item => 'label' in item && item.label === 'More schemes',
  )
  expect(
    more && 'subMenu' in more && Array.isArray(more.subMenu)
      ? more.subMenu.map(item => 'label' in item && item.label)
      : [],
  ).toContain('Rainbow')
})

test('a host validating no snapshot, through maybe or a union, passes the lift', () => {
  const Model = MSAModelF()
  expect(Model.is(undefined)).toBe(false)
  expect(types.maybe(Model).is(undefined)).toBe(true)
  expect(types.union(Model, types.literal('none')).is('none')).toBe(true)
})

test('a field the channel does not read is named and reads as letter', () => {
  const model = makeModel({
    data: { msa, gff },
    residues: {
      encoding: {
        fill: { field: 'residue' },
        color: { field: 'feature' },
      },
    },
  })
  model.setWidth(800)
  expect(model.resolvedResidues.fill?.field).toBe('letter')
  expect(model.cellsFilledBy).toBe('residues')
  expect(model.dataWarnings).toEqual([
    'residues.encoding.fill: field is "residue", and fill reads letter or feature, so it reads letter',
    'residues.encoding.color: field is "feature", and color reads letter, so it reads letter',
  ])
})

test('Domains and back keep the scheme, and returning to the default writes no residues', () => {
  const model = makeModel({ data: { msa, gff } })
  model.setWidth(800)
  model.setResidueScale({ scheme: 'clustal' })
  model.setCellsFilledBy('residues')
  model.setCellsFilledBy('marks')
  expect(model.resolvedResidues.fill).toMatchObject({
    field: 'feature',
    scheme: 'clustal',
  })
  model.setResidueScale({ scheme: 'maeditor' })
  model.setCellsFilledBy('none')
  model.setCellsFilledBy('marks')
  expect(getSnapshot(model).residues).toBeUndefined()
})

test('each settings menu action that returns to the default leaves residues and marks out of the snapshot', () => {
  const model = makeModel({ data: { msa, gff } })
  model.setWidth(800)
  const letters = (on: boolean) => {
    const item = colorSettingsItems(model).find(
      i => 'label' in i && i.label === 'Color the letters, not the cells',
    )
    if (item && 'onClick' in item && item.type === 'checkbox') {
      expect(item.checked).toBe(!on)
      item.onClick()
    }
  }
  letters(true)
  expect(model.cellsFilledBy).toBe('none')
  letters(false)
  expect(model.cellsFilledBy).toBe('marks')
  model.setResidueScale({ scheme: 'maeditor' })
  model.setMarks(marksAtPosition(model.marks, 'pile'))
  model.setMarks(marksAtPosition(model.marks, 'overlap'))
  const snap = getSnapshot(model)
  expect(snap.residues).toBeUndefined()
  expect(snap.marks).toBeUndefined()
})
