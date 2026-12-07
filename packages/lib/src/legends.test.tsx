// @vitest-environment jsdom
//
// model.legends drives two renderings: the on-screen overlay and the column the
// SVG export reserves on the right. The stacking tests take their legends from
// a view that overrides the getter; the tests at the bottom use the encoding
// producer.
import React from 'react'

import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { beforeAll, expect, test } from 'vitest'

import AnnotationLegend from './components/msa/AnnotationLegend.tsx'
import { exportPageSize, getLayout } from './exportLayout.ts'
import MSAModelF from './model.ts'
import { renderToStaticMarkup } from './renderToStaticMarkup.ts'
import { renderToSvg } from './renderToSvg.tsx'
import { createTestModel, installSvgTestEnv } from './svgTestUtil.ts'

import type { LegendSection } from './legendSpec.ts'
import type { MsaViewModel } from './model.ts'
import type { Labels, Rows } from './types.ts'

beforeAll(() => {
  installSvgTestEnv()
})

function modelWithLegends(legends: LegendSection[]): MsaViewModel {
  const model = MSAModelF()
    .views(() => ({
      get legends() {
        return legends
      },
    }))
    .create({
      type: 'MsaView',
      msaFormat: 'fasta',
      height: 400,
      id: 'legend-svg-test',
      data: { msa: '>seq1\nACDEFGHIKL\n>seq2\nACDE-GHIKL' },
    })
  model.setWidth(800)
  return model
}

function exportEntire(model: MsaViewModel) {
  return renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeMinimap: false,
    includeTracks: false,
  })
}

const lineage: LegendSection = {
  id: 'lineage',
  title: 'Lineage',
  items: [
    { value: 'a', label: 'clade A', color: '#ff0000' },
    { value: 'b', label: 'clade B', color: '#00ff00' },
  ],
}

const segment: LegendSection = {
  id: 'segment',
  title: 'Segment',
  items: [{ value: 'ha', label: 'HA', color: '#0000ff' }],
}

// the key box is 8px of padding above and below rows of 16px
const boxHeightOf = (svg: string) =>
  Number(/<rect[^>]*height="(\d+)"[^>]*rx="2"/.exec(svg)![1])
const pageWidthOf = (svg: string) =>
  Number(/<svg[^>]*width="(\d+)"/.exec(svg)![1])

test('both legends draw, each under its title', async () => {
  const svg = await exportEntire(modelWithLegends([lineage, segment]))

  for (const text of ['Lineage', 'clade A', 'clade B', 'Segment', 'HA']) {
    expect(svg).toContain(`>${text}</text>`)
  }
  for (const color of ['#ff0000', '#00ff00', '#0000ff']) {
    expect(svg).toContain(`fill="${color}"`)
  }
  expect(boxHeightOf(svg)).toBe(16 + 5 * 16)
})

test('a lone legend draws its entries and no title', async () => {
  const svg = await exportEntire(modelWithLegends([lineage]))

  expect(svg).toContain('>clade A</text>')
  expect(svg).not.toContain('Lineage')
  expect(boxHeightOf(svg)).toBe(16 + 2 * 16)
})

test('the reserved column measures across every legend', async () => {
  const wide: LegendSection = {
    ...segment,
    items: [{ value: 'ha', label: 'HA'.repeat(30), color: '#0000ff' }],
  }
  const narrow = await exportEntire(modelWithLegends([lineage]))
  const widened = await exportEntire(modelWithLegends([lineage, wide]))

  expect(pageWidthOf(widened)).toBeGreaterThan(pageWidthOf(narrow))
})

test('no reserved column when the list is empty', async () => {
  const empty = await exportEntire(modelWithLegends([]))
  const one = await exportEntire(modelWithLegends([lineage]))

  expect(pageWidthOf(empty)).toBeLessThan(pageWidthOf(one))
})

test('the overlay stacks both legends, titled, in one box', () => {
  const html = renderToStaticMarkup(
    <AnnotationLegend model={modelWithLegends([lineage, segment])} />,
  )

  expect(html.match(/<div class="[^"]*MuiPaper-root/g)).toHaveLength(1)
  for (const text of ['Lineage', 'clade A', 'clade B', 'Segment', 'HA']) {
    expect(html).toContain(`>${text}</span>`)
  }
})

test('the overlay leaves a lone legend untitled', () => {
  const html = renderToStaticMarkup(
    <AnnotationLegend model={modelWithLegends([lineage])} />,
  )

  expect(html).toContain('>clade A</span>')
  expect(html).not.toContain('Lineage')
})

test('the overlay draws nothing for an empty list', () => {
  expect(
    renderToStaticMarkup(<AnnotationLegend model={modelWithLegends([])} />),
  ).toBe('')
})

const partModel = (parts: { labels?: Labels; rows?: Rows }) =>
  createTestModel({
    id: 'legend-encoding-test',
    data: {
      msa: '>duck\nACDEFGHIKL\n>chicken\nACDE-GHIKL',
      tree: '(duck:0.1,chicken:0.2);',
      treeMetadata: JSON.stringify({
        duck: { clade: '2.3.4.4b' },
        chicken: { clade: '2.3.2.1c' },
      }),
    },
    ...parts,
  })

test("a part's legend draws in both renderings", async () => {
  const model = partModel({
    labels: {
      encoding: { color: { field: 'clade', scale: { scheme: 'set1' } } },
    },
  })
  expect(model.legends).toEqual([
    {
      id: 'rowData-clade',
      title: 'clade',
      items: [
        { value: '2.3.2.1c', label: '2.3.2.1c', color: '#e41a1c' },
        { value: '2.3.4.4b', label: '2.3.4.4b', color: '#377eb8' },
      ],
      hides: { kind: 'category', fields: ['clade'] },
    },
  ])

  const svg = await exportEntire(model)
  expect(svg).toContain('>2.3.4.4b</text>')
  expect(svg).toContain('fill="#377eb8"')

  const html = renderToStaticMarkup(<AnnotationLegend model={model} />)
  expect(html).toContain('>2.3.2.1c</span>')
})

test('two parts over one field produce one legend', () => {
  const model = partModel({
    labels: { encoding: { color: { field: 'clade' } } },
    rows: { color: { field: 'clade' } },
  })

  expect(model.legends.map(l => l.title)).toEqual(['clade'])
})

test('a non-breaking space in a label leaves the export valid XML', async () => {
  const svg = await exportEntire(
    modelWithLegends([
      {
        id: 'nbsp',
        title: 'Domain',
        items: [{ value: 'a', label: 'dom one', color: '#ff0000' }],
      },
    ]),
  )
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  expect(doc.querySelector('parsererror')).toBeNull()
  expect(doc.documentElement.getAttribute('font-family')).toBe('sans-serif')
})

test('the export dialog quotes the size the export draws', async () => {
  const model = modelWithLegends([lineage, segment])
  const theme = createJBrowseTheme()
  const opts = { theme, exportType: 'entire' as const, includeTracks: true }
  const svg = await renderToSvg(model, opts)
  const size = exportPageSize(model, getLayout(model, opts))
  expect(pageWidthOf(svg)).toBe(Math.round(size.width))
  expect(Number(/<svg[^>]*height="(\d+)"/.exec(svg)![1])).toBe(
    Math.round(size.height),
  )
})

const clades: LegendSection = {
  id: 'clade',
  title: 'clade',
  items: Array.from({ length: 23 }, (_, i) => ({
    value: `c${i}`,
    label: `clade ${i}`,
    color: '#888888',
  })),
}

const regions: LegendSection = {
  id: 'region',
  title: 'region',
  items: ['Africa', 'Asia', 'Europe', 'NA', 'North America', 'Oceania'].map(
    label => ({ value: label, label, color: '#888888' }),
  ),
}

function cladeModel({
  height,
  rows,
  sections = [clades],
}: {
  height: number
  rows: number
  sections?: LegendSection[]
}) {
  const msa = Array.from({ length: rows }, (_, i) => `>s${i}\nACDE`).join('\n')
  const model = MSAModelF()
    .views(() => ({
      get legends() {
        return sections
      },
    }))
    .create({ type: 'MsaView', msaFormat: 'fasta', height, data: { msa } })
  model.setWidth(800)
  return model
}

test('the overlay lists every row that fits in the alignment area', () => {
  const tall = renderToStaticMarkup(
    <AnnotationLegend model={cladeModel({ height: 900, rows: 2 })} />,
  )
  expect(tall).toContain('>clade 22</span>')
  expect(tall).not.toContain(' more<')

  const short = renderToStaticMarkup(
    <AnnotationLegend model={cladeModel({ height: 300, rows: 2 })} />,
  )
  expect(short).not.toContain('>clade 19</span>')
  expect(short).toMatch(/title="\+\d+ more \([^"]*clade 22\)"/)
})

// each row the overlay lists is one Typography line of 14px, inside 6px of
// padding, so a list longer than the box would scroll its last rows out of a
// static capture with no `+N more` standing for them
test('the overlay list fits its box, every section whole or ending in a count', () => {
  for (const height of [300, 500, 700, 900]) {
    const model = cladeModel({ height, rows: 2, sections: [clades, regions] })
    const html = renderToStaticMarkup(<AnnotationLegend model={model} />)
    const maxHeight = Math.round(model.msaAreaHeight * 0.6)
    const lines = html.match(/<span class="MuiTypography-root/g)!.length
    expect(lines * 14 + 6).toBeLessThanOrEqual(maxHeight)
    expect(html).toMatch(/>(Oceania|\+\d+ more)<\/span><\/div><\/div><\/div>/)
  }
})

test('the export lists every row that fits beside the alignment', async () => {
  const tall = await exportEntire(cladeModel({ height: 300, rows: 40 }))
  expect(tall).toContain('>clade 22</text>')
  expect(tall).not.toContain(' more</text>')

  const short = await exportEntire(cladeModel({ height: 900, rows: 2 }))
  expect(short).toContain('>clade 19</text>')
  expect(short).not.toContain('>clade 20</text>')
  expect(short).toContain('>+3 more</text>')
})
