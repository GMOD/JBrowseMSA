// @vitest-environment jsdom
//
// The track label row. Zooming in grows the font against a tree area the leaf
// labels sized, so a long name can outgrow the space it has; what it must not
// do is wrap, which took the menu button onto a second line outside the
// track's height, underneath the next track's own button.
import React, { act } from 'react'

import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { createRoot } from 'react-dom/client'
import { beforeAll, expect, test } from 'vitest'

import Track from './components/Track.tsx'
import { renderToSvg } from './renderToSvg.tsx'
import {
  createTestModel,
  installSvgTestEnv,
  syntheticProteinMsa,
} from './svgTestUtil.ts'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

beforeAll(() => {
  installSvgTestEnv()
})

test('a track name shares one unwrappable line with its menu button', () => {
  const model = createTestModel({
    id: 'track-label',
    data: { msa: syntheticProteinMsa(4, 20) },
  })
  const track = model.allTracks.find(
    t => t.model.id === 'property-conservation',
  )!
  const container = document.createElement('div')
  document.body.append(container)
  act(() => {
    createRoot(container).render(<Track model={model} track={track} />)
  })

  const label = container.querySelector<HTMLElement>('span[title]')!
  expect(label.textContent).toBe('Property conservation')
  expect(label.style.whiteSpace).toBe('nowrap')
  expect(label.style.textOverflow).toBe('ellipsis')

  const row = label.parentElement!
  expect(row.style.display).toBe('flex')
  expect(row.querySelector('button')).toBe(container.querySelector('button'))
})

test('a name in a track shorter than its line shrinks to fit, descenders and all', () => {
  const model = createTestModel({
    id: 'track-label-short',
    data: { msa: syntheticProteinMsa(4, 20) },
    rowHeight: 20,
  })
  model.setTrackHeight('conservation', 12)
  const track = model.allTracks.find(t => t.model.id === 'conservation')!
  const container = document.createElement('div')
  document.body.append(container)
  act(() => {
    createRoot(container).render(<Track model={model} track={track} />)
  })

  const row =
    container.querySelector<HTMLElement>('span[title]')!.parentElement!
  expect(model.fontSize).toBeGreaterThan(10)
  expect(row.style.fontSize).toBe('10px')
  expect(row.style.lineHeight).toBe('1.2')
})

test('the export cuts a name wider than its column with an ellipsis, inside the page', async () => {
  const model = createTestModel({
    id: 'track-label-export',
    data: { msa: syntheticProteinMsa(4, 20) },
    treeAreaWidth: 60,
  })
  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeTracks: true,
  })
  const names = [...svg.matchAll(/<text[^>]*text-anchor="end"[^>]*>([^<]*)</g)]
    .map(m => m[1]!)
    .filter(name => /^(Prop|Cons)/.test(name))
  expect(names.length).toBeGreaterThan(0)
  for (const name of names) {
    expect(name).toContain('…')
    expect(model.measureText(name, model.fontSize)).toBeLessThanOrEqual(
      model.effectiveTreeAreaWidth - 4,
    )
  }
})

test('the export writes a track name whole in the area fitted to it', async () => {
  const model = createTestModel({
    id: 'track-label-fitted',
    data: { msa: syntheticProteinMsa(4, 20) },
  })
  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeTracks: true,
  })
  expect(svg).toContain('>Property conservation<')
})
