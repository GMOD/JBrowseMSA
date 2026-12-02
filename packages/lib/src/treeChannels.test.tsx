// @vitest-environment jsdom
//
// The tree's parts: `nodes.encoding.color` fills each internal node's bubble
// from its support value, the label Newick writes after the node's closing
// paren, and `labels.encoding.text` names the rowData field each tip label
// draws, with `genome` read where it names none.
import { preorder } from '@gmod/newick'
import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import { renderToSvg } from './renderToSvg.tsx'
import { createTestModel, installSvgTestEnv } from './svgTestUtil.ts'

import type { MsaViewModel } from './model.ts'
import type { Labels, Nodes, PartColor } from './types.ts'

const msa = `>human
ACDEFGHIKL
>mouse
ACDEFGHIKL
>chicken
ACDEFGHIKL
>duck
ACDEFGHIKL`

const tree = '((human:0.1,mouse:0.1)95:0.2,(chicken:0.3,duck:0.3)40:0.1);'

const rowData = {
  human: { strain: 'Homo sapiens', genome: 'GRCh38' },
  mouse: { genome: 'GRCm39' },
}

const support: PartColor = {
  field: 'support',
  scale: { type: 'threshold', domain: [70], range: ['#d73027', '#1a9850'] },
}

function makeModel(parts: { nodes?: Nodes; labels?: Labels } = {}) {
  return createTestModel({
    id: 'tree-channels-test',
    data: { msa, tree, treeMetadata: JSON.stringify(rowData) },
    ...parts,
  })
}

const supportNodes = { nodes: { encoding: { color: support } } }

function exportSvg(model: MsaViewModel) {
  installSvgTestEnv()
  return renderToSvg(model, {
    theme: createJBrowseTheme(),
    exportType: 'entire',
  })
}

// the fill per node, keyed by the node's label
function supportColors(model: MsaViewModel) {
  const names = new Map(preorder(model.tree).map(node => [node.id, node.name]))
  return Object.fromEntries(
    [...(model.nodeColors ?? [])].map(
      ([id, color]) => [names.get(id) ?? id, color] as const,
    ),
  )
}

test('nodes.encoding.color colors each labelled internal node through its scale', () => {
  const model = makeModel(supportNodes)
  expect(supportColors(model)).toEqual({ '95': '#1a9850', '40': '#d73027' })
  expect(model.legends).toEqual([
    {
      id: 'rowData-support',
      title: 'support',
      items: [
        { value: '< 70', label: '< 70', color: '#d73027' },
        { value: '≥ 70', label: '≥ 70', color: '#1a9850' },
      ],
    },
  ])
})

test('no nodes.encoding.color leaves every bubble plain', () => {
  expect(makeModel().nodeColors).toBeUndefined()
})

test('the export fills the bubbles in the scale colors', async () => {
  const svg = await exportSvg(makeModel(supportNodes))
  expect(svg).toContain('fill="#1a9850"')
  expect(svg).toContain('fill="#d73027"')
})

test('nodes.show: false draws no bubble and keeps the support colors', async () => {
  const model = makeModel({
    nodes: { show: false, encoding: { color: support } },
  })
  const fills = (svg: string) => svg.split('fill="#1a9850"').length
  expect(model.nodesShown).toBe(false)
  expect(fills(await exportSvg(model))).toBeLessThan(
    fills(await exportSvg(makeModel(supportNodes))),
  )
  expect(supportColors(model)).toEqual({ '95': '#1a9850', '40': '#d73027' })
})

test('nodes.labels.show draws the Newick label of each internal node', async () => {
  const hidden = await exportSvg(makeModel())
  const shown = await exportSvg(
    makeModel({ nodes: { labels: { show: true } } }),
  )
  expect(hidden).not.toContain('>95</text>')
  expect(shown).toContain('>95</text>')
})

test('setNodesShown and setNodeLabelsShown write nodes and keep its encoding', () => {
  const model = makeModel(supportNodes)
  model.setNodesShown(false)
  model.setNodeLabelsShown(true)
  expect(getSnapshot(model).nodes).toEqual({
    show: false,
    labels: { show: true },
    encoding: { color: support },
  })
  model.setNodesShown(true)
  model.setNodeLabelsShown(false)
  expect(getSnapshot(model).nodes).toEqual({ encoding: { color: support } })
})

test('a hidden support value leaves its bubble plain', () => {
  const model = makeModel({
    nodes: { encoding: { color: { field: 'support' } } },
  })
  const section = model.legends[0]!
  expect(section.hides).toEqual({ kind: 'category', fields: ['support'] })
  model.toggleLegendItem(section.hides!, '95')

  expect(Object.keys(supportColors(model))).toEqual(['40'])
  expect(getSnapshot(model).hiddenCategories).toEqual([
    { field: 'support', value: '95' },
  ])
})

test('the tip labels read genome where labels.encoding.text names no field', () => {
  const model = makeModel()
  expect(model.labelField).toBe('genome')
  expect(model.labelOf('human')).toBe('GRCh38')
  expect(model.labelOf('chicken')).toBe('chicken')
})

test('labels.encoding.text names the field the tip labels draw, else the row name', async () => {
  const model = makeModel({
    labels: { encoding: { text: { field: 'strain' } } },
  })
  expect(model.labelOf('human')).toBe('Homo sapiens')
  expect(model.labelOf('mouse')).toBe('mouse')

  const svg = await exportSvg(model)
  expect(svg).toContain('>Homo sapiens</text>')
  expect(svg).not.toContain('GRCh38')
})

test('node support reads the labelled internal nodes, so no tip counts as missing', () => {
  const model = makeModel({
    nodes: {
      encoding: {
        color: {
          ...support,
          legend: { title: 'support', missingLabel: 'no support' },
        },
      },
    },
  })
  const legend = model.legends.find(l => l.title === 'support')!
  expect(legend.items.map(item => item.label)).not.toContain('no support')
})
