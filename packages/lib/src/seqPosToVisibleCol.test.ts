// jbrowse-plugin-msaview and packages/structure light the column this gives, so
// a residue the row lacks has to give none.
import { expect, test } from 'vitest'

import MSAModelF from './model.ts'

function modelOf(msa: string, snapshot: Record<string, unknown> = {}) {
  const model = MSAModelF().create({
    type: 'MsaView',
    data: { msa },
    ...snapshot,
  })
  model.setWidth(800)
  return model
}

function colsOf(model: ReturnType<typeof modelOf>, positions: number[]) {
  return positions.map(pos => model.seqPosToVisibleCol('r', pos))
}

test('gives the column of each residue and undefined outside the row', () => {
  const model = modelOf('>r\nA-TG--\n>s\nACTGAA')
  expect(colsOf(model, [-1, 0, 1, 2, 3, 9])).toEqual([
    undefined,
    0,
    2,
    3,
    undefined,
    undefined,
  ])
})

test('an all-gap row has no residue at position 0', () => {
  expect(colsOf(modelOf('>r\n----\n>s\nACTG'), [0])).toEqual([undefined])
})

test('counts past hidden columns and gives undefined on one', () => {
  // column 1 has a residue in one row of three
  const model = modelOf('>r\nACTG\n>s\nA-TG\n>t\nA-TG', {
    allowedGappyness: 50,
  })
  expect(colsOf(model, [0, 1, 2, 3])).toEqual([0, undefined, 1, 2])
})
