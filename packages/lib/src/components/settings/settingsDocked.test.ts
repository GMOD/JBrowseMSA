import { expect, test } from 'vitest'

import MSAModelF from '../../model.ts'

function openedAt(width: number) {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    height: 400,
    data: { msa: '>a\nACGT\n>b\nACGT' },
  })
  model.setWidth(width)
  model.setSettingsOpen(true)
  return model
}

test('the settings panel takes its width out of a view with room for both', () => {
  const model = openedAt(1000)
  expect(model.settingsDocked).toBe(true)
  expect(model.width).toBe(720)
})

test('the settings panel leaves a narrow view its whole width', () => {
  const model = openedAt(370)
  expect(model.settingsDocked).toBe(false)
  expect(model.width).toBe(370)
  expect(model.msaAreaWidth).toBeGreaterThan(0)
})
