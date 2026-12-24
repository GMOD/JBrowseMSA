// @vitest-environment jsdom
//
// The SVG export draws the `highlights` layer: a bordered band with its label
// over the alignment, a residue span at the column the row's gaps put it in,
// and a row set tinted across both the tree and the alignment.
import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { enableStaticRendering } from 'mobx-react'
import { beforeAll, expect, test } from 'vitest'

import { installHeadlessRenderEnv } from './headlessRenderEnv.ts'
import MSAModelF from './model.ts'
import { renderToSvg } from './renderToSvg.tsx'

import type { Highlight } from './types.ts'

beforeAll(() => {
  enableStaticRendering(true)
  installHeadlessRenderEnv()
})

const msa = `>seq1
ACDEFGHIKL
>seq2
AC--FGHIKL
>seq3
ACDEFGHIKL`

async function exportWith(
  highlights: Highlight[],
  {
    highlightedColumns,
    relativeTo,
  }: { highlightedColumns?: number[]; relativeTo?: string } = {},
) {
  const model = MSAModelF().create({
    id: 'highlight-svg-test',
    type: 'MsaView',
    height: 400,
    msaFormat: 'fasta',
    data: { msa },
    highlights,
    relativeTo,
  })
  model.setWidth(800)
  model.setHighlightedColumns(highlightedColumns)
  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
  })
  return { model, svg }
}

const rects = (svg: string) => svg.match(/<rect[^>]*>/g) ?? []

test('a labeled column span draws a band and its label', async () => {
  const { model, svg } = await exportWith([
    { start: 3, end: 5, label: 'motif', color: 'rgb(1, 2, 3)' },
  ])
  const { colWidth, totalHeight } = model
  const band = rects(svg).find(
    r => r.includes(`x="${2 * colWidth}"`) && r.includes('rgb(1, 2, 3)'),
  )
  expect(band).toBeDefined()
  expect(band).toContain(`width="${3 * colWidth}"`)
  expect(band).toContain(`height="${totalHeight}"`)
  expect(svg).toContain('>motif<')
})

test('a residue span lands where the row has its residues', async () => {
  const { model, svg } = await exportWith([
    { row: 'seq2', start: 3, end: 3, color: 'rgb(9, 9, 9)' },
  ])
  expect(model.resolvedHighlights[0]).toMatchObject({
    startCol: 4,
    endCol: 4,
  })
  const band = rects(svg).find(r => r.includes('rgb(9, 9, 9)'))
  expect(band).toContain(`x="${4 * model.colWidth}"`)
})

test('a row set tints the row in the tree and the alignment', async () => {
  const { model, svg } = await exportWith([
    { rows: ['seq3'], label: 'odd one out', color: 'rgb(7, 7, 7)' },
  ])
  const { rowHeight, effectiveTreeAreaWidth, totalWidth } = model
  const tints = rects(svg).filter(
    r =>
      r.includes('fill="#070707" fill-opacity="0.18"') &&
      r.includes(`y="${2 * rowHeight}"`),
  )
  expect(tints.map(r => /width="([^"]+)"/.exec(r)?.[1])).toEqual(
    expect.arrayContaining([`${effectiveTreeAreaWidth}`, `${totalWidth}`]),
  )
  expect(svg).toContain('>odd one out<')
})

test('highlighted columns and the reference row export as they draw', async () => {
  const { model, svg } = await exportWith([], {
    highlightedColumns: [1, 2],
    relativeTo: 'seq2',
  })
  const { colWidth, rowHeight, totalWidth, totalHeight } = model

  const band = rects(svg).find(r => r.includes('#ff8c00'))
  expect(band).toContain(`x="${colWidth}"`)
  expect(band).toContain(`width="${2 * colWidth}"`)
  expect(band).toContain(`height="${totalHeight}"`)

  const referenceRules = rects(svg).filter(
    r => r.includes('#0080ff') && r.includes(`width="${totalWidth}"`),
  )
  expect(referenceRules.map(r => / y="([^"]+)"/.exec(r)?.[1])).toEqual([
    `${rowHeight}`,
    `${2 * rowHeight - 1}`,
  ])
  for (const rule of referenceRules) {
    expect(rule).toContain('height="1"')
  }
})

test('the reference rules stop at the last column of a view wider than the alignment', async () => {
  const { model } = await exportWith([], { relativeTo: 'seq2' })
  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'viewport',
  })
  const { totalWidth, msaAreaWidth } = model
  expect(msaAreaWidth).toBeGreaterThan(totalWidth)
  const widths = rects(svg)
    .filter(r => r.includes('#0080ff') && r.includes('height="1"'))
    .map(r => /width="([^"]+)"/.exec(r)?.[1])
  expect(widths).toEqual([`${totalWidth}`, `${totalWidth}`])
})

test('a band across every column keeps the letters under it', async () => {
  const { model, svg } = await exportWith([{ start: 1, end: 10 }])
  expect(model.showMsaLetters).toBe(true)
  // the band covers the alignment exactly, which svgcanvas used to read as a
  // request to clear the drawing
  expect((svg.match(/<text/g) ?? []).length).toBeGreaterThan(20)
})

// label boxes, as `x|y` of the text inside them
function labels(svg: string) {
  return [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].map(m => ({
    text: m[2]!,
    x: Number(/ x="([\d.-]+)"/.exec(m[1]!)?.[1]),
    y: Number(/ y="([\d.-]+)"/.exec(m[1]!)?.[1]),
  }))
}

test('two labels a column apart do not overdraw each other', async () => {
  const { svg } = await exportWith([
    { start: 4, end: 4, label: 'p248' },
    { start: 5, end: 5, label: 'p249' },
  ])
  const drawn = labels(svg)
  const first = drawn.find(l => l.text === 'p248')!
  const second = drawn.find(l => l.text === 'p249')!

  expect(first).toBeDefined()
  expect(second).toBeDefined()
  // both labels are wider than the single column they title, so the second one
  // steps down a row rather than landing on top of the first
  expect(second.y).toBeGreaterThanOrEqual(first.y + 17)
})

test('a band scrolled off the left keeps its label in frame', async () => {
  const model = MSAModelF().create({
    id: 'highlight-scroll-test',
    type: 'MsaView',
    height: 400,
    msaFormat: 'fasta',
    data: { msa: `>seq1\n${'ACDEFGHIKL'.repeat(30)}` },
    highlights: [{ start: 1, end: 200, label: 'kinase domain' }],
  })
  model.setWidth(1000)
  model.doScrollX(-1000)
  expect(model.scrollX).toBe(-1000)

  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'viewport',
  })
  // the alignment layer sits at its own origin, so an x inside it is on screen
  // -- the band starts 1000px to the left of it
  const label = labels(svg).find(l => l.text === 'kinase domain')!
  expect(label).toBeDefined()
  expect(label.x).toBeGreaterThanOrEqual(0)
  expect(label.x).toBeLessThan(model.msaCanvasWidth)
})

async function exportBracket(includeTracks: boolean) {
  const model = MSAModelF().create({
    id: 'highlight-bracket-test',
    type: 'MsaView',
    height: 400,
    msaFormat: 'fasta',
    data: { msa },
    highlights: [
      {
        start: 3,
        end: 5,
        label: 'motif',
        color: 'rgba(1, 2, 3, 0.2)',
        mark: 'bracket',
      },
    ],
  })
  model.setWidth(800)
  model.setHoveredHighlight(model.resolvedHighlights[0]!.key)
  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeTracks,
  })
  return { model, svg }
}

test('a bracket exports its strip and an opaque outline, and no hover', async () => {
  const { svg } = await exportBracket(true)
  expect(labels(svg).filter(l => l.text === 'motif')).toHaveLength(1)
  expect(svg).toContain('rgb(1, 2, 3)')
  expect(svg).not.toContain('rgba(0, 0, 0, 0.08)')
  expect(svg).not.toContain('bold 11px')
})

test('a bracket exported without its strip draws as a labeled band', async () => {
  const { model, svg } = await exportBracket(false)
  const band = rects(svg).find(r => r.includes('fill-opacity="0.2"'))
  expect(band).toContain(`x="${2 * model.colWidth}"`)
  expect(band).toContain(`width="${3 * model.colWidth}"`)
  expect(svg).toContain('>motif<')
})

test('brackets two columns apart each export their label, a lane apart', async () => {
  const model = MSAModelF().create({
    id: 'highlight-bracket-lanes-test',
    type: 'MsaView',
    height: 400,
    msaFormat: 'fasta',
    colWidth: 4,
    data: { msa: `>seq1\n${'ACDEFGHIKL'.repeat(10)}` },
    highlights: [38, 40, 44].map(p => ({
      start: p,
      end: p,
      label: `Ambler ${p}`,
      mark: 'bracket' as const,
    })),
  })
  model.setWidth(800)
  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeTracks: true,
  })
  const drawn = labels(svg).filter(l => l.text.startsWith('Ambler'))
  expect(drawn.map(l => l.text)).toEqual([
    'Ambler 38',
    'Ambler 40',
    'Ambler 44',
  ])
  expect(new Set(drawn.map(l => l.y)).size).toBe(3)
})
