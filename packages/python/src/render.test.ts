// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'

import { createRender } from './render.ts'

import type { Traits } from './render.ts'
import type { AnyModel, Experimental, Host } from '@anywidget/types'
import type { MSAViewerProps, Residues } from 'react-msaview'

const mounted = {
  props: [] as MSAViewerProps[],
  destroyed: 0,
}

const render = createRender((_el, props) => {
  mounted.props.push(props)
  return {
    update: next => {
      mounted.props.push({ ...mounted.props.at(-1), ...next })
    },
    destroy: () => {
      mounted.destroyed++
    },
  }
})

const clustal: Residues = {
  encoding: { fill: { field: 'letter', scale: { scheme: 'clustal' } } },
}

const defaults: Traits = {
  msa: '',
  tree: '',
  gff: '',
  msa_url: '',
  tree_url: '',
  gff_url: '',
  msa_filehandle: null,
  tree_filehandle: null,
  gff_filehandle: null,
  residues: null,
  height: null,
  col_width: null,
  row_height: null,
  allowed_gappyness: null,
  highlights: [],
  features: [],
  highlight_columns: [],
  clades: [],
  column_tracks: [],
  residue_mappings: [],
  row_coordinates: [],
  row_data: {},
  labels: null,
  branches: null,
  nodes: null,
  encoding: null,
  row_panels: [],
  rows: null,
  facet: null,
  marks: null,
  relative_to: null,
  region: null,
  selection: null,
  trim_to_selection: false,
  tree_area_width: null,
  hide_header: false,
  theme: 'auto',
  clicked: null,
  viewport: null,
  _retired: {},
}

type Handler = (...args: never[]) => void

function fakeModel(traits: Partial<Traits>) {
  const store: Traits = { ...defaults, ...traits }
  const handlers = new Map<string, Handler[]>()
  const saved: Partial<Traits>[] = []
  const model = {
    get: <K extends keyof Traits>(k: K) => store[k],
    set: <K extends keyof Traits>(k: K, v: Traits[K]) => {
      store[k] = v
    },
    save_changes: () => {
      saved.push({
        clicked: store.clicked,
        viewport: store.viewport,
        selection: store.selection,
      })
    },
    on(event: string, cb: Handler) {
      handlers.set(event, [...(handlers.get(event) ?? []), cb])
    },
    off(event?: string | null, cb?: Handler | null) {
      if (event) {
        handlers.set(
          event,
          (handlers.get(event) ?? []).filter(h => h !== cb),
        )
      }
    },
    send: () => {},
    widget_manager: { get_model: () => Promise.reject(unavailable()) },
  } satisfies AnyModel<Traits>
  return {
    ...model,
    change: <K extends keyof Traits>(k: K, v: Traits[K]) => {
      store[k] = v
      for (const cb of handlers.get(`change:${k}`) ?? []) {
        cb()
      }
    },
    handlers,
    saved,
  }
}

function unavailable() {
  return new Error('not available in this test')
}

const host: Host = {
  getWidget: () => Promise.reject(unavailable()),
  getModel: () => Promise.reject(unavailable()),
}

const experimental: Experimental = {
  invoke: () => Promise.reject(unavailable()),
}

function renderWidget(
  model: ReturnType<typeof fakeModel>,
  el = document.createElement('div'),
  renderer = render,
) {
  return renderer({
    model,
    el,
    signal: new AbortController().signal,
    host,
    experimental,
  }) as (() => void) | undefined
}

afterEach(() => {
  mounted.props = []
  mounted.destroyed = 0
  delete document.body.dataset.jpThemeLight
  vi.restoreAllMocks()
})

test('traits become MSAViewer props, with empty values left unset', () => {
  renderWidget(
    fakeModel({
      msa: '>a\nMK\n',
      tree_url: 'https://example.org/t.nh',
      residues: clustal,
      hide_header: true,
    }),
  )
  expect(mounted.props[0]).toMatchObject({
    msa: '>a\nMK\n',
    tree: undefined,
    msaUrl: undefined,
    treeUrl: 'https://example.org/t.nh',
    msaFilehandle: undefined,
    treeFilehandle: undefined,
    residues: clustal,
    height: undefined,
    relativeTo: undefined,
    hideHeader: true,
    theme: 'light',
  })
})

test('rows and facet reach the viewer, and None unsets them', () => {
  const model = fakeModel({
    rows: { sort: ['A'], tree: { order: 'ladderize', root: 'midpoint' } },
    facet: 'host',
  })
  renderWidget(model)
  expect(mounted.props[0]).toMatchObject({
    rows: { sort: ['A'], tree: { order: 'ladderize', root: 'midpoint' } },
    facet: 'host',
  })
  model.change('rows', { tree: { root: { outgroup: ['A', 'B'] } } })
  expect(mounted.props.at(-1)?.rows).toEqual({
    tree: { root: { outgroup: ['A', 'B'] } },
  })
  model.change('rows', null)
  model.change('facet', null)
  expect(mounted.props.at(-1)?.rows).toBeUndefined()
  expect(mounted.props.at(-1)?.facet).toBeUndefined()
})

test('the labels, branches, nodes and encoding parts reach the viewer whole, and None unsets them', () => {
  const parts = {
    labels: {
      encoding: { color: { field: 'host' }, text: { field: 'strain' } },
    },
    branches: { encoding: { color: { value: '#333333' } } },
    nodes: {
      show: false,
      labels: { show: true },
      encoding: { color: { field: 'support' } },
    },
    encoding: { color: { field: 'type' }, text: { field: 'Name' } },
  }
  const model = fakeModel(parts)
  renderWidget(model)
  expect(mounted.props[0]).toMatchObject(parts)
  for (const part of ['labels', 'branches', 'nodes', 'encoding'] as const) {
    model.change(part, null)
    expect(mounted.props.at(-1)?.[part]).toBeUndefined()
  }
})

test('residues reaches the viewer whole, and None unsets it', () => {
  const letters: Residues = {
    encoding: {
      fill: clustal.encoding?.fill,
      color: {
        field: 'letter',
        scale: { domain: ['K', 'R'], range: ['#1f77b4', '#1f77b4'] },
      },
    },
  }
  const model = fakeModel({ residues: letters })
  renderWidget(model)
  expect(mounted.props[0]?.residues).toEqual(letters)
  model.change('residues', clustal)
  expect(mounted.props.at(-1)?.residues).toEqual(clustal)
  model.change('residues', null)
  expect(mounted.props.at(-1)?.residues).toBeUndefined()
})

test('a trait change updates the mounted viewer', () => {
  const model = fakeModel({})
  renderWidget(model)
  model.change('highlights', [{ start: 3, end: 5 }])
  expect(mounted.props.at(-1)?.highlights).toEqual([{ start: 3, end: 5 }])
})

test('a change to the 11.x keyword arguments updates the mounted viewer', () => {
  const model = fakeModel({ _retired: { drawTree: false } })
  renderWidget(model)
  model.change('_retired', { drawTree: true })
  expect(mounted.props.at(-1)).toMatchObject({ drawTree: true })
})

test('a click reports the cell to the kernel, and a clear reports null', () => {
  const model = fakeModel({})
  renderWidget(model)
  const cell = { column: 4, row: 'a', residue: 2, letter: 'K' }
  mounted.props[0]!.onCellClick!(cell)
  mounted.props[0]!.onCellClick!(undefined)
  expect(model.saved.map(s => s.clicked)).toEqual([cell, null])
})

test('the viewport reports once scrolling settles', () => {
  vi.useFakeTimers()
  const model = fakeModel({})
  renderWidget(model)
  for (let start = 1; start < 20; start++) {
    mounted.props[0]!.onViewportChange!({
      startColumn: start,
      endColumn: start + 30,
    })
  }
  expect(model.saved).toEqual([])
  vi.runAllTimers()
  expect(model.saved.map(s => s.viewport)).toEqual([
    { startColumn: 19, endColumn: 49 },
  ])
  vi.useRealTimers()
})

test('the selection reports once a drag settles, and the trait sets it', () => {
  vi.useFakeTimers()
  const model = fakeModel({ selection: { start: 2, end: 4 } })
  renderWidget(model)
  expect(mounted.props[0]?.selection).toEqual({ start: 2, end: 4 })

  for (let end = 5; end < 9; end++) {
    mounted.props[0]!.onSelectionChange!({ start: 2, end, rows: ['a'] })
  }
  expect(model.saved).toEqual([])
  vi.runAllTimers()
  expect(model.saved.map(s => s.selection)).toEqual([
    { start: 2, end: 8, rows: ['a'] },
  ])

  mounted.props[0]!.onSelectionChange!(undefined)
  vi.runAllTimers()
  expect(model.saved.at(-1)?.selection).toBeNull()

  model.change('selection', { start: 1, end: 1 })
  expect(mounted.props.at(-1)?.selection).toEqual({ start: 1, end: 1 })
  vi.useRealTimers()
})

test("theme 'auto' follows JupyterLab's theme attribute as it changes", async () => {
  document.body.dataset.jpThemeLight = 'false'
  renderWidget(fakeModel({}))
  expect(mounted.props[0]?.theme).toBe('dark')
  document.body.dataset.jpThemeLight = 'true'
  await new Promise(resolve => setTimeout(resolve))
  expect(mounted.props.at(-1)?.theme).toBe('light')
})

test('an explicit theme ignores the host', () => {
  document.body.dataset.jpThemeLight = 'false'
  renderWidget(fakeModel({ theme: 'light' }))
  expect(mounted.props[0]?.theme).toBe('light')
})

test('a mount that throws leaves the error in the cell', () => {
  const el = document.createElement('div')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  renderWidget(
    fakeModel({}),
    el,
    createRender(() => {
      throw new Error('no canvas')
    }),
  )
  expect(el.textContent).toContain('no canvas')
})

test('cleanup unregisters the handlers and destroys the viewer', () => {
  const model = fakeModel({})
  renderWidget(model)?.()
  expect(mounted.destroyed).toBe(1)
  expect([...model.handlers.values()].flat()).toEqual([])
})
