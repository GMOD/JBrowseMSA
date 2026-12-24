// @vitest-environment jsdom
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import MSAModelF from './model.ts'
import { bandOrder, facetOf, passesFilters, pruneTree } from './rowTransform.ts'
import { viewerSnapshot } from './viewerSnapshot.ts'

import type { FacetSpec, NodeWithIds, Rows } from './types.ts'

const msa = `>A
MKAA
>B
MKAA
>C
MRAA
>D
MRAA
>E
MRAA`

const rowData = {
  A: { host: 'duck', year: 2015, clade: '2.3.4.4b' },
  B: { host: 'chicken', year: 2009, clade: '2.3.2.1c' },
  C: { host: 'duck', year: 2021, clade: '2.3.4.4b' },
  D: { host: 'goose', year: 2012, clade: '2.3.2.1c' },
  E: { host: 'chicken' },
}

function makeModel(
  { rows, facet }: { rows?: Rows; facet?: FacetSpec } = {},
  tree?: string,
) {
  const model = MSAModelF().create({
    id: 'row-transform-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa,
      tree,
      treeMetadata: JSON.stringify(rowData),
    },
    rows,
    facet: facetOf(facet),
  })
  model.setWidth(800)
  return model
}

function leaf(name: string): NodeWithIds {
  return { id: name, name, children: [] }
}

test('a filter keeps the rows passing every test, a row with no value failing', () => {
  expect(
    passesFilters({ host: 'duck' }, [{ field: 'host', oneOf: ['duck'] }]),
  ).toBe(true)
  expect(
    passesFilters({ year: '2015' }, [{ field: 'year', oneOf: [2015] }]),
  ).toBe(true)
  expect(passesFilters({ year: '2015' }, [{ field: 'year', gte: 2010 }])).toBe(
    true,
  )
  expect(passesFilters({ year: '2009' }, [{ field: 'year', gte: 2010 }])).toBe(
    false,
  )
  expect(passesFilters({}, [{ field: 'year', gte: 0 }])).toBe(false)
  expect(
    passesFilters({ host: 'duck', year: '2009' }, [
      { field: 'host', oneOf: ['duck'] },
      { field: 'year', gte: 2010, lte: 2020 },
    ]),
  ).toBe(false)
})

test('pruning drops the refused tips and the nodes left empty, and keeps ids', () => {
  const ab: NodeWithIds = {
    id: 'ab',
    name: 'ab',
    children: [leaf('A'), leaf('B')],
  }
  const cd: NodeWithIds = {
    id: 'cd',
    name: 'cd',
    children: [leaf('C'), leaf('D')],
  }
  const tree: NodeWithIds = { id: 'root', name: 'root', children: [ab, cd] }
  const pruned = pruneTree(tree, name => name !== 'C' && name !== 'D')!
  expect(pruned.children).toEqual([ab])
  expect(pruned.id).toBe('root')
  expect(pruneTree(tree, () => true)).toBe(tree)
  expect(pruneTree(tree, () => false)).toBeUndefined()
  const unary = pruneTree(tree, name => name !== 'D')!
  expect(unary.children[0]).toBe(ab)
  expect(unary.children[1]!.id).toBe('cd')
  expect(unary.children[1]!.children.map(n => n.name)).toEqual(['C'])
})

test('bands stack in the listed order, then in natural order', () => {
  expect(bandOrder(['10', '2', 'b', 'a'])).toEqual(['2', '10', 'a', 'b'])
  expect(bandOrder(['10', '2', 'b', 'a'], ['b', 'z'])).toEqual([
    'b',
    '2',
    '10',
    'a',
  ])
})

test('without a tree, a sort orders the rows, with no-value rows last either way', () => {
  expect(makeModel({ rows: { sort: [{ field: 'year' }] } }).rowNames).toEqual([
    'B',
    'D',
    'A',
    'C',
    'E',
  ])
  expect(
    makeModel({ rows: { sort: [{ field: 'year', order: 'descending' }] } })
      .rowNames,
  ).toEqual(['C', 'A', 'D', 'B', 'E'])
})

test('a second sort key breaks the ties of the first', () => {
  expect(
    makeModel({
      rows: {
        sort: [{ field: 'host' }, { field: 'year', order: 'descending' }],
      },
    }).rowNames,
  ).toEqual(['B', 'E', 'C', 'A', 'D'])
})

test('without a tree, a filter drops rows and a facet stacks the rest in labelled bands', () => {
  const model = makeModel({
    rows: {
      filter: [{ field: 'host', oneOf: ['duck', 'chicken'] }],
      sort: [{ field: 'year' }],
    },
    facet: { field: 'host', sort: ['duck'] },
  })
  expect(model.rowNames).toEqual(['A', 'C', 'B', 'E'])
  expect(
    model.resolvedClades.map(({ rows, mark, label }) => ({
      rows,
      mark,
      label,
    })),
  ).toEqual([
    { rows: [0, 1], mark: 'bracket', label: 'duck' },
    { rows: [2, 3], mark: 'bracket', label: 'chicken' },
  ])
  expect(model.cladeGutterWidth).toBeGreaterThan(0)
  expect(model.dataWarnings).toEqual([])
})

test('listing no value in a facet sort moves the rows without one', () => {
  const model = makeModel({ facet: { field: 'clade', sort: [''] } })
  expect(model.rowNames).toEqual(['E', 'B', 'D', 'A', 'C'])
  expect(model.resolvedClades.map(c => c.label)).toEqual([
    '2.3.2.1c',
    '2.3.4.4b',
  ])
})

test('a facet whose labels run up passes the direction to its bands and narrows the gutter', () => {
  const across = makeModel({ facet: 'host' })
  const up = makeModel({ facet: { field: 'host', labelDirection: 'up' } })
  expect(up.resolvedClades.map(c => c.labelDirection)).toEqual([
    'up',
    'up',
    'up',
  ])
  expect(up.cladeGutterWidth).toBeLessThan(across.cladeGutterWidth)
  expect(up.dataWarnings).toEqual([])
})

test('the rows with no value for the facet field sit last with no label', () => {
  const model = makeModel({ facet: { field: 'clade' } })
  expect(model.rowNames).toEqual(['B', 'D', 'A', 'C', 'E'])
  expect(model.resolvedClades.map(c => c.label)).toEqual([
    '2.3.2.1c',
    '2.3.4.4b',
  ])
})

test('a filter takes the host field predicate', () => {
  expect(
    makeModel({ rows: { filter: [{ field: 'year', gte: 2012 }] } }).rowNames,
  ).toEqual(['A', 'C', 'D'])
  expect(
    makeModel({ rows: { filter: [{ field: 'year', valid: false }] } }).rowNames,
  ).toEqual(['E'])
  expect(
    makeModel({ rows: { filter: [{ field: 'host', equal: 'chicken' }] } })
      .rowNames,
  ).toEqual(['B', 'E'])
})

test('a filter test that does not read is left out and named', () => {
  const model = makeModel({
    rows: {
      filter: [
        { field: 'host', oneOf: ['duck'] },
        // @ts-expect-error a test the filter does not take, which is the warning
        { field: 'year', above: 2010 },
      ],
    },
  })
  expect(model.rowNames).toEqual(['A', 'C'])
  expect(model.dataWarnings).toEqual([
    'rows.filter[1] is left out: above is not a test: a filter takes field and one of equal, lt, lte, gt, gte, oneOf, noneOf, valid',
  ])
})

test('a row filter writing equal beside oneOf applies both and says so', () => {
  const model = makeModel({
    rows: { filter: [{ field: 'host', equal: 'chicken', oneOf: ['duck'] }] },
  })
  expect(model.dataWarnings).toEqual([
    'rows.filter[0]: equal "chicken" is none of the values oneOf lists, and a value must pass both, so nothing passes: write equal or oneOf alone',
    'rows.filter keeps none of the 5 rows, so every row is shown',
  ])
})

test('a filter keeping no row is left unapplied and warned about', () => {
  const model = makeModel({
    rows: { filter: [{ field: 'host', oneOf: ['swan'] }] },
  })
  expect(model.rowNames).toEqual(['A', 'B', 'C', 'D', 'E'])
  expect(model.dataWarnings).toEqual([
    'rows.filter keeps none of the 5 rows, so every row is shown',
  ])
})

const tree = '(((A,C),(B,D)),E);'

test('under a tree, a filter prunes the tree to the kept tips', () => {
  const model = makeModel(
    { rows: { filter: [{ field: 'host', oneOf: ['duck', 'goose'] }] } },
    tree,
  )
  expect(model.rowNames).toEqual(['A', 'C', 'D'])
  expect(model.treeTips.names).toHaveLength(5)
})

test('under a tree, a field key is not applied and a warning says why', () => {
  const model = makeModel({ rows: { sort: [{ field: 'year' }] } }, tree)
  expect(model.rowNames).toEqual(['A', 'C', 'B', 'D', 'E'])
  expect(model.dataWarnings).toEqual([
    'The tree sets the row order, so the field keys of rows.sort are not applied',
  ])
})

test('without a tree, the named rows lead in the order listed', () => {
  expect(makeModel({ rows: { sort: ['D', 'B'] } }).rowNames).toEqual([
    'D',
    'B',
    'A',
    'C',
    'E',
  ])
})

test('the named rows lead and the field keys order the rest, wherever each is listed', () => {
  const expected = ['E', 'B', 'D', 'A', 'C']
  expect(
    makeModel({ rows: { sort: ['E', { field: 'year' }] } }).rowNames,
  ).toEqual(expected)
  expect(
    makeModel({ rows: { sort: [{ field: 'year' }, 'E'] } }).rowNames,
  ).toEqual(expected)
})

test('the named rows lead within their facet band', () => {
  const model = makeModel({
    rows: { sort: ['C', 'E'] },
    facet: 'host',
  })
  expect(model.rowNames).toEqual(['E', 'B', 'C', 'A', 'D'])
})

test('under a tree, each clade rotates towards the named rows', () => {
  const model = makeModel({ rows: { sort: ['B', 'E'] } }, tree)
  expect(model.rowNames).toEqual(['B', 'D', 'A', 'C', 'E'])
  expect(model.dataWarnings).toEqual([])
  expect(makeModel({ rows: { sort: ['E'] } }, tree).rowNames).toEqual([
    'E',
    'A',
    'C',
    'B',
    'D',
  ])
})

test('a named row the alignment does not have is warned about', () => {
  const model = makeModel({ rows: { sort: ['Z', 'B'] } })
  expect(model.rowNames).toEqual(['B', 'A', 'C', 'D', 'E'])
  expect(model.dataWarnings).toEqual([
    'rows.sort names 1 rows the alignment does not have: Z',
  ])
})

test('under a tree, a facet labels each band that is a clade and keeps the order', () => {
  const model = makeModel({ facet: { field: 'clade' } }, tree)
  const order = model.rowNames
  expect(order).toEqual(['A', 'C', 'B', 'D', 'E'])
  expect(
    model.resolvedClades.map(({ rows, label }) => ({
      label,
      names: order.slice(rows[0], rows[1] + 1),
    })),
  ).toEqual([
    { label: '2.3.2.1c', names: ['B', 'D'] },
    { label: '2.3.4.4b', names: ['A', 'C'] },
  ])
  expect(model.dataWarnings).toEqual([])
})

const splitTree = '((A,(B,C)),(D,E));'

test('under a tree, a band that is not a clade draws nothing and is counted', () => {
  const model = makeModel({ facet: { field: 'host' } }, splitTree)
  expect(model.resolvedClades.map(c => c.label)).toEqual(['goose'])
  expect(model.dataWarnings).toEqual([
    '2 of 3 facet bands are not clades of the tree and draw no label: chicken, duck',
  ])
})

test('a band that is a clade once the filter prunes the tree draws', () => {
  const model = makeModel(
    {
      rows: { filter: [{ field: 'host', oneOf: ['duck', 'goose'] }] },
      facet: { field: 'host' },
    },
    splitTree,
  )
  expect(model.rowNames).toEqual(['A', 'C', 'D'])
  expect(model.resolvedClades.map(c => c.label)).toEqual(['duck', 'goose'])
  expect(model.dataWarnings).toEqual([])
})

test('the snapshot stores a facet field name as { field }, and a reroot keeps it', () => {
  const rows: Rows = { filter: [{ field: 'host', valid: true }] }
  const model = makeModel({ rows, facet: 'clade' }, tree)
  model.setTreeRoot('midpoint')
  expect(getSnapshot(model).facet).toEqual({ field: 'clade' })
  expect(getSnapshot(model).rows).toEqual({
    ...rows,
    tree: { root: 'midpoint' },
  })
  expect(model.resolvedClades.map(c => c.label)).toEqual([
    '2.3.2.1c',
    '2.3.4.4b',
  ])
  const plain = JSON.stringify(getSnapshot(makeModel()))
  expect(plain).not.toContain('rows')
  expect(plain).not.toContain('facet')
})

test('setFacet reads a field name as { field }', () => {
  const model = makeModel()
  model.setFacet('host')
  expect(model.facet).toEqual({ field: 'host' })
  model.setFacet(undefined)
  expect(model.facet).toBeUndefined()
})

test('the MSAViewer props reach the snapshot the viewer creates', () => {
  const model = MSAModelF().create({
    ...viewerSnapshot({
      msa,
      rowData,
      rows: { sort: [{ field: 'year' }] },
      facet: 'host',
    }),
    msaFormat: 'fasta',
  })
  expect(model.rowNames).toEqual(['B', 'E', 'A', 'C', 'D'])
})

test('a tree and an alignment whose names differ are named', () => {
  const warnings = (
    text: string,
    newick: string,
    msaFormat: 'fasta' | 'stockholm' = 'fasta',
  ) => {
    const model = MSAModelF().create({
      type: 'MsaView',
      msaFormat,
      data: { msa: text, tree: newick },
    })
    model.setWidth(800)
    return model.warnings
  }
  expect(warnings('>a_x\nAA\n>b_x\nCC', "('a x':1,'b x':1);")).toEqual([
    '2 of 2 tree tips name no row of the alignment and draw no sequence: a x, b x',
    '2 of 2 rows of the alignment are not in the tree and are not drawn: a_x, b_x',
  ])
  expect(warnings('>a\nAA\n>b\nCC\n>c\nDD', '(a:1,b:1);')).toEqual([
    '1 of 3 rows of the alignment are not in the tree and are not drawn: c',
  ])
  expect(warnings('>chr1:1-2\nAA\n>b\nCC', '(chr1_1-2:1,b:1);')).toEqual([])
  // the Stockholm parser does not look a row up under the underscore
  expect(
    warnings(
      '# STOCKHOLM 1.0\nk:1 AA\nb CC\n//\n',
      '(k_1:1,b:1);',
      'stockholm',
    ),
  ).toEqual([
    '1 of 2 tree tips name no row of the alignment and draw no sequence: k_1',
    '1 of 2 rows of the alignment are not in the tree and are not drawn: k:1',
  ])
  expect(warnings('>a\nAA\n>b\nCC', '')).toEqual([])
  expect(warnings('', '(a:1,b:1);')).toEqual([])
})

test('sequences left out for repeating a name are named', () => {
  const warnings = (text: string) => {
    const model = MSAModelF().create({ type: 'MsaView', data: { msa: text } })
    model.setWidth(800)
    return [model.rowNames, model.warnings]
  }
  expect(
    warnings(
      '>Homo sapiens\nACDE\n>Homo erectus\nWWWW\n>Pan troglodytes\nACDF\n',
    ),
  ).toEqual([
    ['Homo', 'Pan'],
    [
      '1 sequence repeats the name of an earlier one and is not drawn: Homo; in a FASTA file, a name ends at the first space',
    ],
  ])
  expect(warnings('>a\nACDE\n>b\nACDF\n')).toEqual([['a', 'b'], []])
})

test('rows.sort orders exponents by value', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: {
      msa: '>a\nAC\n>b\nAC\n>c\nAC',
      treeMetadata: JSON.stringify({
        a: { e: 0.5 },
        b: { e: 1e-7 },
        c: { e: 0.01 },
      }),
    },
    rows: { sort: [{ field: 'e' }] },
  })
  expect(model.rowNames).toEqual(['b', 'c', 'a'])
})
