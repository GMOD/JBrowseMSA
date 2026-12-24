// @vitest-environment jsdom
//
// A view scrolled past the end of a smaller alignment draws nothing on screen,
// and with everything fitting it shows no scrollbar to come back by.
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { afterEach, expect, test, vi } from 'vitest'

import MSAModelF from './model.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const names = Array.from({ length: 200 }, (_, i) => `r${i}`)
const msa = names.map(n => `>${n}\n${'MKWL'.repeat(250)}`).join('\n')
const tree = `((${names.slice(0, 3).join(',')}),(${names.slice(3).join(',')}));`

function scrolledToTheEnd() {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    height: 400,
    data: { msa, tree },
  })
  model.setWidth(800)
  model.setScrollX(model.maxScrollX)
  model.setScrollY(model.maxScrollY)
  expect(model.scrollX).toBeLessThan(-1000)
  expect(model.scrollY).toBeLessThan(-1000)
  return model
}

test('focusing a small clade from the bottom row shows it', () => {
  const model = scrolledToTheEnd()
  model.setShowOnly(
    model.leaves.find(l => l.data.name === 'r0')!.parent!.data.id,
  )
  expect(model.numRows).toBe(3)
  expect(model.scrollY).toBe(0)
})

test('collapsing a clade from the bottom row keeps the last rows on screen', () => {
  const model = scrolledToTheEnd()
  model.toggleCollapsed(
    model.leaves.find(l => l.data.name === 'r9')!.parent!.data.id,
  )
  expect(model.numRows).toBe(4)
  expect(model.scrollY).toBe(0)
})

test('trimming to a selection from the last column shows the selection', () => {
  const model = scrolledToTheEnd()
  model.setSelection({ start: 1, end: 5 })
  model.setTrimToSelection(true)
  expect(model.numColumns).toBe(5)
  expect(model.scrollX).toBe(0)
})

test('resetting a zoom keeps the last column on screen', () => {
  const model = scrolledToTheEnd()
  model.setColWidth(40)
  model.setScrollX(model.maxScrollX)
  model.resetZoom()
  expect(model.scrollX).toBe(model.maxScrollX)
})

test('a restored view keeps its scroll', () => {
  const model = scrolledToTheEnd()
  const { scrollX, scrollY } = model
  const restored = MSAModelF().create(getSnapshot(model))
  restored.setWidth(800)
  expect([restored.scrollX, restored.scrollY]).toEqual([scrollX, scrollY])
})

// the metadata that filters the rows arrives before the alignment
test('a restored view keeps its scroll whichever file loads first', async () => {
  const meta = JSON.stringify(
    Object.fromEntries(names.map((n, i) => [n, { k: i < 100 ? 'a' : 'b' }])),
  )
  const files: Record<string, string> = { msa, tree, meta }
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    height: 400,
    rows: { filter: [{ field: 'k', oneOf: ['b'] }] },
    data: { msa, tree, treeMetadata: meta },
  })
  model.setWidth(800)
  model.setScrollY(model.maxScrollY)

  const release: Record<string, () => void> = {}
  vi.stubGlobal('fetch', async (input: Request | URL | string) => {
    const url = input instanceof Request ? input.url : String(input)
    const name = url.split('/').pop()!
    await new Promise<void>(resolve => {
      release[name] = resolve
    })
    return new Response(files[name], { status: 200 })
  })
  const at = (name: string) => ({
    uri: `http://localhost/${name}`,
    locationType: 'UriLocation' as const,
  })
  const restored = MSAModelF().create({
    ...getSnapshot(model),
    data: {},
    msaFilehandle: at('msa'),
    treeFilehandle: at('tree'),
    treeMetadataFilehandle: at('meta'),
  })
  restored.setWidth(800)
  for (const [name, loaded] of [
    ['tree', () => !!restored.data.tree],
    ['meta', () => !!restored.data.treeMetadata],
    ['msa', () => !!restored.data.msa],
  ] as const) {
    await vi.waitFor(() => {
      expect(release[name]).toBeDefined()
    })
    release[name]!()
    await vi.waitFor(() => {
      expect(loaded()).toBe(true)
    })
  }
  expect(restored.numRows).toBe(model.numRows)
  expect(restored.scrollY).toBe(model.scrollY)
})
