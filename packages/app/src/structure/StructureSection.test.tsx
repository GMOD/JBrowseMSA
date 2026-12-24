// @vitest-environment jsdom
import React, { act } from 'react'

import { createRoot } from 'react-dom/client'
import { MSAModelF } from 'react-msaview'
import { expect, test, vi } from 'vitest'

import StructureSection from './StructureSection'

import type * as Structure from 'react-msaview-structure'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const looked: { rowName: string; accession?: string }[] = []

vi.mock('react-msaview-structure', async importOriginal => ({
  ...(await importOriginal<typeof Structure>()),
  findStructures: ({
    rowName,
    accession,
  }: {
    rowName: string
    accession?: string
  }) => {
    looked.push({ rowName, accession })
    return Promise.resolve({ candidates: [], accession })
  },
}))

test('an accession typed for one row is not looked up for the next', async () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    data: { msa: '>myseq\nMEEPQSD\n>sp|P00533|EGFR_HUMAN\nMEEPQSD\n' },
  })
  model.setWidth(800)
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<StructureSection model={model} />)
    await Promise.resolve()
  })
  const pick = (row: number) =>
    act(async () => {
      model.setMouseClickPos(1, row)
      await Promise.resolve()
    })
  const accessionInput = () =>
    container.querySelector<HTMLInputElement>('input[placeholder="P04637"]')
  await pick(0)
  await act(async () => {
    const input = accessionInput()!
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, 'P04637')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await Promise.resolve()
  })
  expect(accessionInput()?.value).toBe('P04637')
  await pick(1)
  expect(accessionInput()).toBeNull()
  await act(async () => {
    ;[...container.querySelectorAll('button')]
      .find(b => b.textContent === 'Find structure')!
      .click()
    await Promise.resolve()
  })
  expect(looked).toEqual([
    { rowName: 'sp|P00533|EGFR_HUMAN', accession: undefined },
  ])
  await act(async () => {
    root.unmount()
    await Promise.resolve()
  })
})
