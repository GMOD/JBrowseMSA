// @vitest-environment jsdom
//
// The top-level `encoding` every feature mark inherits: `color` colors each
// span of the annotation overlay by a field of the features, and `text` names
// the field drawn inside a span. A feature carrying a GFF `color=` keeps that
// color whatever the scale says.
import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { beforeAll, expect, test } from 'vitest'

import { renderToSvg } from './renderToSvg.tsx'
import { createTestModel, installSvgTestEnv } from './svgTestUtil.ts'

import type { MsaViewModel } from './model.ts'
import type { ColumnTrackSpec, FeatureEncodingSpec } from './types.ts'

beforeAll(() => {
  installSvgTestEnv()
})

const row = 'ACDEFGHIKLMNPQRSTVWYACDEFGHIKL'
const msa = `>seq1\n${row}\n>seq2\n${row}`

const gff = [
  '##gff-version 3',
  'seq1\tsrc\tprotein_match\t1\t10\t.\t.\t.\tName=kinase;group=enzyme',
  'seq2\tsrc\tprotein_match\t1\t10\t.\t.\t.\tName=myb;group=binder',
  'seq1\tsrc\tprotein_match\t21\t30\t.\t.\t.\tName=flagged;group=enzyme;color=255,0,0',
].join('\n')

function makeModel(encoding?: FeatureEncodingSpec) {
  const model = createTestModel({ id: 'feature-encodings-test', data: { msa } })
  model.applyGFFText(gff)
  model.setEncoding(encoding)
  return model
}

const byGroup = { color: { field: 'group' } }

function fillOf(model: MsaViewModel, accession: string) {
  const annotation = model.filteredAnnotations.find(
    a => a.accession === accession,
  )!
  return model.featureColors.get(annotation)!.fill
}

// the scale sorts its domain, so binder takes the palette's first color
test('encoding.color colors two features by the field they differ on', () => {
  const model = makeModel(byGroup)

  expect(fillOf(model, 'myb')).toBe('#F8766D')
  expect(fillOf(model, 'kinase')).toBe('#00BFC4')
})

test('a feature carrying color= keeps its own color under the scale', () => {
  const scaled = makeModel(byGroup)
  expect(fillOf(scaled, 'flagged')).toBe('rgb(255,0,0)')

  const plain = makeModel()
  expect(fillOf(plain, 'flagged')).toBe('rgb(255,0,0)')
})

test('the accession palette fills a span no encoding.color colors', () => {
  const model = makeModel()

  expect(fillOf(model, 'kinase')).toBe(model.fillPalette.kinase)
})

test('a value the map leaves out draws grey, not off the accession palette', () => {
  const model = makeModel({
    color: {
      field: 'group',
      scale: { domain: ['enzyme'], range: ['#e41a1c'], unknown: '' },
    },
  })

  expect(fillOf(model, 'kinase')).toBe('#e41a1c')
  expect(fillOf(model, 'myb')).toBe('#d9d9d9')
})

test('the domain legend lists the values of the field encoding.color reads', () => {
  const model = makeModel({
    color: {
      field: 'group',
      scale: {
        domain: ['enzyme', 'binder'],
        range: ['#e41a1c', '#377eb8'],
        unknown: '',
      },
    },
  })

  expect(model.legends).toEqual([
    {
      id: 'domains',
      title: 'group',
      items: [
        { value: 'enzyme', label: 'enzyme', color: '#e41a1c' },
        { value: 'binder', label: 'binder', color: '#377eb8' },
      ],
      hides: { kind: 'category', fields: ['group'] },
    },
  ])
})

test('hiding a feature type leaves the rest in the colors they had', () => {
  const model = makeModel(byGroup)
  model.setFilter('myb', false)

  expect(fillOf(model, 'kinase')).toBe('#00BFC4')
  expect(model.legends[0]!.items.map(e => e.value)).toEqual(['enzyme'])
})

test('the domain legend keeps the accessions where encoding.color is unset', () => {
  const { title, items } = makeModel().legends[0]!

  expect(title).toBe('Domains')
  expect(items.map(e => e.value)).toEqual(['kinase', 'myb', 'flagged'])
})

test('the export fills each span from the scale and labels it from the field', async () => {
  const model = makeModel({ ...byGroup, text: { field: 'Name' } })
  const band = model.domainBands.get('seq1')![0]!
  const x = band.startCol * model.colWidth
  const width = (band.endCol - band.startCol) * model.colWidth

  const svg = await renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
    includeMinimap: false,
    includeTracks: false,
  })

  const rects = svg.match(/<rect[^>]*>/g) ?? []
  expect(
    rects.some(
      r =>
        r.includes('fill="#00BFC4"') &&
        r.includes(`x="${x}"`) &&
        r.includes(`width="${width}"`),
    ),
  ).toBe(true)
  for (const label of ['kinase', 'myb', 'flagged']) {
    expect(svg).toContain(`>${label}</text>`)
  }
})

test('an encoding.color {value} fills every span without its own color and lists no key', () => {
  const model = makeModel({ color: { value: '#123456' } })

  expect(fillOf(model, 'kinase')).toBe('#123456')
  expect(fillOf(model, 'flagged')).toBe('rgb(255,0,0)')
  expect(model.legends).toEqual([])
})

const ssTrack: ColumnTrackSpec = {
  id: 'ss',
  name: 'Secondary structure',
  mark: 'features',
  features: [
    { start: 2, end: 6, group: 'enzyme', Name: 'helix' },
    { start: 8, end: 12, group: 'other', Name: 'strand' },
  ],
}

test('a features track naming no encoding reads the top-level one', () => {
  const model = makeModel({ ...byGroup, text: { field: 'Name' } })
  model.setColumnTracks([ssTrack])

  const { colors, labels, scale } = model.featureTrackScales.get('ss')!
  expect([...colors.values()].map(c => c.fill)).toEqual([
    fillOf(model, 'kinase'),
    scale!.colorOf('other'),
  ])
  expect([...(labels?.values() ?? [])]).toEqual(['helix', 'strand'])
  expect(scale!.items.map(item => item.value)).toEqual([
    'binder',
    'enzyme',
    'other',
  ])
  expect(model.scaleProblems).toEqual([])
})

test("a features track's own encoding wins over the top-level one", () => {
  const model = makeModel({ ...byGroup, text: { field: 'Name' } })
  model.setColumnTracks([
    {
      ...ssTrack,
      encoding: { color: { value: '#abcdef' }, text: { field: 'group' } },
    },
  ])

  const { colors, labels } = model.featureTrackScales.get('ss')!
  expect([...colors.values()].map(c => c.fill)).toEqual(['#abcdef', '#abcdef'])
  expect([...(labels?.values() ?? [])]).toEqual(['enzyme', 'other'])
})
