import { expect, test } from 'vitest'

import MSAModelF from './model.ts'

// column 2 holds one residue in three rows, so a 50% threshold hides it
const msa = '>r\nM-KTAY\n>s\nMLKTAY\n>t\nM-KTAY'

function makeModel() {
  const model = MSAModelF().create({
    type: 'MsaView',
    data: { msa },
    hideGaps: false,
    allowedGappyness: 50,
  })
  model.setWidth(800)
  return model
}

// jbrowse-plugin-msaview marks the codon under mouseClickCol on the genome
test('a clicked residue stays the clicked one as columns before it are hidden', () => {
  const model = makeModel()
  model.setMouseClickPos(3, 0)
  const clicked = { column: 4, row: 'r', residue: 3, letter: 'T' }
  expect(model.clickedCell).toEqual(clicked)

  model.setHideGaps(true)
  expect(model.mouseClickCol).toBe(2)
  expect(model.clickedCell).toEqual(clicked)
  expect(model.visibleColToSeqPos('r', model.mouseClickCol!)).toBe(2)

  model.setSelection({ start: 3, end: 5 })
  model.setTrimToSelection(true)
  expect(model.mouseClickCol).toBe(1)
  expect(model.clickedCell).toEqual(clicked)
})

test('a click on a column that is then hidden marks none, and comes back with it', () => {
  const model = makeModel()
  model.setMouseClickPos(1, 1)
  model.setHideGaps(true)
  expect(model.mouseClickCol).toBeUndefined()
  expect(model.clickedCell).toBeUndefined()
  model.setHideGaps(false)
  expect(model.clickedCell).toEqual({
    column: 2,
    row: 's',
    residue: 2,
    letter: 'L',
  })
})

test('a clicked row stays the clicked one when a row above it is hidden', () => {
  const model = makeModel()
  model.setMouseClickPos(3, 1)
  model.toggleCollapsed(model.leaves[0]!.data.id)
  expect(model.mouseClickRow).toBe(0)
  expect(model.clickedCell).toMatchObject({ row: 's', residue: 4 })
})
