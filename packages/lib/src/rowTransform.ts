import { preorder } from '@gmod/newick'

import { passesPredicate } from './fieldPredicate.ts'
import { compareGroupKeys } from './groupKeys.ts'
import { leafIndex, leaves, mrca } from './hierarchy.ts'

import type { HierarchyNode } from './hierarchy.ts'
import type {
  Clade,
  FacetSpec,
  NodeWithIds,
  RowFacet,
  RowFilter,
  Rows,
  RowSort,
  RowSortKey,
  RowTree,
} from './types.ts'

type RowFields = (name: string) => Record<string, string> | undefined

function fieldValue(fields: RowFields, name: string, field: string) {
  return fields(name)?.[field] ?? ''
}

/** `facet` as stored: a field name read as `{ field }` */
export function facetOf(facet: FacetSpec | undefined) {
  return typeof facet === 'string' ? { field: facet } : facet
}

function isObject<T>(value: T): value is T & object {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * The members of `rows` each in the shape the viewer reads, a member of
 * another shape left out, which `rowsShapeNotes` names
 */
export function readRows(rows: Rows | undefined): Rows {
  const given = isObject(rows) ? rows : {}
  const { filter, sort, tree, color } = given
  return {
    ...(Array.isArray(filter) ? { filter } : {}),
    ...(Array.isArray(sort) ? { sort } : {}),
    ...(isObject(tree) ? { tree } : {}),
    ...(isObject(color) ? { color } : {}),
  }
}

const rowsShapes = [
  ['filter', 'a list of field predicates', Array.isArray],
  ['sort', 'a list of row names and {field, order} keys', Array.isArray],
  ['tree', 'an object of order and root', isObject],
  ['color', 'a color object', isObject],
] as const

/** `rows`, and each member of it, written in a shape the viewer does not read */
export function rowsShapeNotes(rows: unknown) {
  return rows === undefined
    ? []
    : isObject(rows)
      ? rowsShapes.flatMap(([member, shape, reads]) => {
          const value: unknown = Reflect.get(rows, member)
          return value === undefined || reads(value)
            ? []
            : [
                `rows.${member} is ${JSON.stringify(value)}, and rows.${member} is ${shape}, so nothing reads it`,
              ]
        })
      : [
          `rows is ${JSON.stringify(rows)}, and rows is an object of filter, sort, color and tree, so nothing reads it`,
        ]
}

/**
 * `rows` with `change` written into `rows.tree`, where a member set to
 * undefined leaves the tree, an empty tree leaves `rows`, and an empty `rows`
 * is undefined
 */
export function withRowTree(rows: Rows = {}, change: RowTree) {
  const { tree, ...rest } = rows
  const { order, root } = { ...tree, ...change }
  const next: Rows = {
    ...rest,
    ...(order === undefined && root === undefined
      ? {}
      : {
          tree: {
            ...(order === undefined ? {} : { order }),
            ...(root === undefined ? {} : { root }),
          },
        }),
  }
  return Object.keys(next).length > 0 ? next : undefined
}

/**
 * `rows` with `sort` in `rows.sort`, the other members kept, where undefined
 * leaves the sort out and an empty `rows` is undefined
 */
export function withRowSort(rows: Rows = {}, sort?: RowSort[]) {
  const { sort: _replaced, ...rest } = rows
  const next: Rows = { ...rest, ...(sort === undefined ? {} : { sort }) }
  return Object.keys(next).length > 0 ? next : undefined
}

/** whether a row passes every test */
export function passesFilters(
  fields: Record<string, string> | undefined,
  filters: RowFilter[],
) {
  return valuesPassFilters(field => fields?.[field], filters)
}

/** whether the values `valueOf` reads pass every test */
export function valuesPassFilters(
  valueOf: (field: string) => string | undefined,
  filters: RowFilter[],
) {
  return filters.every(filter => passesPredicate(valueOf(filter.field), filter))
}

/**
 * The tree with every tip `keep` refuses removed, and every internal node left
 * with no children removed with it. A node keeps its id, and a subtree losing
 * nothing is the same object, so `collapsed`, `rotated` and `showOnly` still
 * name their nodes. Undefined where no tip is kept.
 */
export function pruneTree(tree: NodeWithIds, keep: (name: string) => boolean) {
  const kept = new Map<NodeWithIds, NodeWithIds | undefined>()
  for (const node of preorder(tree).toReversed()) {
    if (node.children.length === 0) {
      kept.set(node, keep(node.name) ? node : undefined)
    } else {
      const children = node.children.flatMap(child => {
        const k = kept.get(child)
        return k ? [k] : []
      })
      kept.set(
        node,
        children.length === 0
          ? undefined
          : children.length === node.children.length &&
              children.every((child, i) => child === node.children[i])
            ? node
            : { ...node, children },
      )
    }
  }
  return kept.get(tree)
}

/** the row names `sort` lists, which lead in that order */
export function leadRows(sort: readonly RowSort[] = []) {
  return sort.filter(entry => typeof entry === 'string')
}

/** the field keys of `sort`, which order the rows it does not name */
export function sortKeys(sort: readonly RowSort[] = []) {
  return sort.filter(entry => typeof entry !== 'string')
}

/** a comparison putting the rows `lead` names first, in its order */
function compareByLead(lead: readonly string[]) {
  const rank = new Map(lead.map((name, i) => [name, i]))
  return (a: string, b: string) =>
    compareRanks(rank.get(a) ?? Infinity, rank.get(b) ?? Infinity)
}

/** a comparison of two ranks, where Infinity ranks after every number */
export function compareRanks(a: number, b: number) {
  return a === b ? 0 : a < b ? -1 : 1
}

function compareBySort(sort: RowSortKey[], fields: RowFields) {
  return (a: string, b: string) => {
    for (const { field, order } of sort) {
      const x = fieldValue(fields, a, field)
      const y = fieldValue(fields, b, field)
      if (x !== y) {
        const byValue = compareGroupKeys(x, y)
        return x === '' || y === '' || order !== 'descending'
          ? byValue
          : -byValue
      }
    }
    return 0
  }
}

/**
 * The band values in the order the bands stack: the values `listed` names,
 * then the rest in natural order, with the no-value band last
 */
export function bandOrder(values: Iterable<string>, listed: string[] = []) {
  const present = new Set(values)
  return [
    ...listed.filter(value => present.has(value)),
    ...[...present]
      .filter(value => !listed.includes(value))
      .toSorted(compareGroupKeys),
  ]
}

/**
 * A tree with no branches, the rows as the root's children: the rows `sort`
 * names first, in its order, then the rest in the order its field keys give,
 * all stacked into the facet's bands. Each band keeps that order, and a sort
 * is stable, so rows that tie keep the file's order. A tree with branches
 * keeps its own order.
 */
export function arrangeRows(
  tree: NodeWithIds,
  fields: RowFields,
  sort: readonly RowSort[] = [],
  facet?: RowFacet,
) {
  if (!tree.noTree) {
    return tree
  }
  const byLead = compareByLead(leadRows(sort))
  const byKeys = compareBySort(sortKeys(sort), fields)
  const sorted =
    sort.length > 0
      ? tree.children.toSorted(
          (a, b) => byLead(a.name, b.name) || byKeys(a.name, b.name),
        )
      : tree.children
  const children = facet
    ? bandRows(
        sorted,
        node => fieldValue(fields, node.name, facet.field),
        facet,
      )
    : sorted
  return children === tree.children ? tree : { ...tree, children }
}

function bandRows<T>(rows: T[], valueOf: (row: T) => string, facet: RowFacet) {
  const values = rows.map(valueOf)
  const band = new Map(bandOrder(values, facet.sort).map((v, i) => [v, i]))
  return rows
    .map((row, i) => ({ row, band: band.get(values[i]!)! }))
    .toSorted((a, b) => a.band - b.band)
    .map(({ row }) => row)
}

/**
 * One `bracket` clade per band, labelled with its value, over the rows in
 * `names`. Under a tree a band names its tips as an `mrca`, so it resolves
 * only where they are a clade; without one the rows are stacked by band, and a
 * band names its first and last row as a `range`. The no-value rows draw none.
 */
export function facetClades(
  names: string[],
  fields: RowFields,
  facet: RowFacet,
  underTree: boolean,
): Clade[] {
  const bands = new Map<string, string[]>()
  for (const name of names) {
    const value = fieldValue(fields, name, facet.field)
    if (value !== '') {
      const band = bands.get(value)
      if (band) {
        band.push(name)
      } else {
        bands.set(value, [name])
      }
    }
  }
  return bandOrder(bands.keys(), facet.sort).map(value => {
    const tips = bands.get(value)!
    return {
      ...(underTree
        ? { mrca: tips }
        : { range: [tips[0]!, tips.at(-1)!] as [string, string] }),
      tips: tips.length,
      mark: 'bracket' as const,
      label: value,
      ...(facet.labelDirection ? { labelDirection: facet.labelDirection } : {}),
    }
  })
}

/** the names of a tree's tips, from the file's last to its first */
export function tipNames(tree: NodeWithIds) {
  return preorder(tree)
    .filter(node => node.children.length === 0)
    .map(node => node.name)
}

/** the labels of the `mrca` bands whose tips are not one clade of `root` */
export function bandsNotClades(clades: Clade[], root: HierarchyNode) {
  const index = leafIndex(root)
  return clades.flatMap(clade => {
    const node = clade.mrca ? mrca(root, clade.mrca, index) : undefined
    return node && leaves(node).length === clade.tips ? [] : [clade.label ?? '']
  })
}
