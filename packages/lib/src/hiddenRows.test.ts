// @vitest-environment jsdom
import { expect, test } from 'vitest'

import { viewMenuItems } from './components/header/menuBarItems.ts'
import MSAModelF from './model.ts'

const msa = ['A', 'B', 'C', 'D', 'E'].map(n => `>${n}\nMKWL`).join('\n')

function makeModel(tree?: string) {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa, tree },
  })
  model.setWidth(800)
  return model
}

function hide(model: ReturnType<typeof makeModel>, names: string[]) {
  const ids = names.map(
    name => model.leaves.find(l => l.data.name === name)!.data.id,
  )
  for (const id of ids) {
    model.toggleCollapsed(id)
  }
}

function showItem(model: ReturnType<typeof makeModel>) {
  return viewMenuItems(model).find(
    item =>
      'label' in item &&
      typeof item.label === 'string' &&
      item.label.includes('hidden'),
  )
}

test('hiding both tips of a pair leaves the rest of the tree drawn', () => {
  const model = makeModel('(((A:1,B:1):1,(C:1,D:1):1):1,E:3);')
  hide(model, ['A', 'B'])
  expect(model.rowNames).toEqual(['C', 'D', 'E'])
  expect(Number.isFinite(model.hierarchy.x)).toBe(true)
  expect(model.hierarchy.children).toHaveLength(2)
})

test('View brings back the hidden rows and keeps a collapsed clade collapsed', () => {
  const model = makeModel('(((A:1,B:1):1,(C:1,D:1):1):1,E:3);')
  expect(showItem(model)).toBeUndefined()
  const clade = model.leaves.find(l => l.data.name === 'C')!.parent!.data.id
  hide(model, ['A', 'E'])
  model.toggleCollapsed(clade)
  expect(model.numRows).toBe(2)
  const item = showItem(model)
  expect(item && 'label' in item && item.label).toBe('Show 2 hidden rows')
  if (item && 'onClick' in item) {
    Reflect.apply(item.onClick, undefined, [])
  }
  expect([...model.collapsed]).toEqual([clade])
  expect(model.numRows).toBe(4)
  expect(showItem(model)).toBeUndefined()
})

test('a file with no tree brings its rows back too', () => {
  const model = makeModel()
  hide(model, ['A', 'B', 'C', 'D', 'E'])
  expect(model.numRows).toBe(0)
  model.showHiddenRows()
  expect(model.rowNames).toEqual(['A', 'B', 'C', 'D', 'E'])
})

test('hiding a row named root hides that row alone', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: '>root\nAC\n>b\nAC\n>c\nAC' },
  })
  model.setWidth(800)
  hide(model, ['root'])
  expect(model.rowNames).toEqual(['b', 'c'])
  model.showHiddenRows()
  expect(model.rowNames).toEqual(['root', 'b', 'c'])
})
