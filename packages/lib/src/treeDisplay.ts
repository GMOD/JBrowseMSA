import { midpointRoot, preorder, rerootTree } from '@gmod/newick'
import { generateNodeIds } from 'msa-parsers'

import { cladeHighlightAlpha, cladeHighlightColor } from './constants.ts'
import {
  collapse,
  descendants,
  find,
  forEachDescendant,
  hierarchy,
  leafIndex,
  leaves,
  mrca,
  sort,
  sum as hierarchySum,
} from './hierarchy.ts'
import { compareRanks } from './rowTransform.ts'
import { withAlpha } from './util.ts'

import type { HierarchyNode } from './hierarchy.ts'
import type {
  Clade,
  NodeWithIds,
  ResolvedClade,
  TreeOrder,
  TreeRoot,
} from './types.ts'
import type { NewickNode } from '@gmod/newick'

function pushReversed(stack: HierarchyNode[], nodes: HierarchyNode[]) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    stack.push(nodes[i]!)
  }
}

/**
 * The on-screen row that shows each tip, in the order the tree draws them: its
 * own, or the row of the collapsed node standing for it. A hidden tip, or one
 * out of focus, has none.
 */
function tipRows(root: HierarchyNode) {
  const rows = new Map<string, number>()
  let row = 0
  const stack = [root]
  while (stack.length > 0) {
    const node = stack.pop()!
    if (node.children?.length) {
      pushReversed(stack, node.children)
    } else {
      const hidden = [node]
      while (hidden.length > 0) {
        const tip = hidden.pop()!
        const kids = tip.children ?? tip._children
        if (kids?.length) {
          pushReversed(hidden, kids)
        } else {
          rows.set(tip.data.name, row)
        }
      }
      row++
    }
  }
  return rows
}

/** the first and last rows showing any of `names`, undefined where none does */
function rowSpan(
  names: string[],
  rowOf: Map<string, number>,
): [number, number] | undefined {
  let first = Infinity
  let last = -Infinity
  for (const name of names) {
    const row = rowOf.get(name)
    if (row !== undefined) {
      first = Math.min(first, row)
      last = Math.max(last, row)
    }
  }
  return first <= last ? [first, last] : undefined
}

/** the names of `order` from one of two to the other, none where it lacks one */
function runBetween(order: string[], ends: [string, string]) {
  const [a, b] = ends.map(name => order.indexOf(name)).toSorted((x, y) => x - y)
  return a === undefined || b === undefined || a === -1
    ? []
    : order.slice(a, b + 1)
}

/**
 * The rows a clade covers and the node an `mrca` names, or undefined when the
 * clade does not resolve: a tip name the tree does not have or has twice, or a
 * leaf count `tips` disagrees with. A `range` counts its tips in one of
 * `orders`, which list them whether or not a row shows them, so a collapsed
 * clade, a hidden row and a tip out of focus all count. `index` is the memoized
 * leaf pass over the tree.
 */
function cladeRows(
  clade: Clade,
  root: HierarchyNode,
  index: Map<string, HierarchyNode | undefined>,
  orders: string[][],
  rowOf: Map<string, number>,
): { rows: [number, number]; nodeId?: string } | undefined {
  if (clade.range) {
    const { range, tips } = clade
    const run = range.every(name => index.get(name))
      ? orders
          .map(order => runBetween(order, range))
          .find(names => names.length === tips)
      : undefined
    const rows = run && rowSpan(run, rowOf)
    return rows && { rows }
  }
  const node = clade.mrca ? mrca(root, clade.mrca, index) : undefined
  if (!node) {
    return undefined
  }
  const nodeTips = leaves(node).map(tip => tip.data.name)
  const rows =
    nodeTips.length === clade.tips ? rowSpan(nodeTips, rowOf) : undefined
  return rows && { rows, nodeId: node.data.id }
}

/**
 * Every clade that resolves, with its fill color settled, against the rows of
 * `displayed`, the tree as drawn. The tree panel resolves against the
 * displayed rows and the overview against its own, so both take the tree they
 * draw. A `range` counts its tips in any of `orders`, by default the order the
 * rows of `displayed` give. A `range` record names no node, so its `op`, which needs one, drops,
 * and a record left with neither a mark nor an op drops with it.
 */
export function resolveClades(
  clades: Clade[],
  root: HierarchyNode,
  displayed: HierarchyNode,
  orders?: string[][],
): ResolvedClade[] {
  const index = leafIndex(root)
  const rowOf = tipRows(displayed)
  const counted = orders ?? [[...rowOf.keys()]]
  return clades.flatMap(clade => {
    const resolved = cladeRows(clade, root, index, counted, rowOf)
    const op = resolved?.nodeId === undefined ? undefined : clade.op
    return resolved && (clade.mark !== undefined || op !== undefined)
      ? [
          {
            ...resolved,
            mark: clade.mark,
            op,
            color: withAlpha(
              clade.color ?? cladeHighlightColor,
              cladeHighlightAlpha,
            ),
            markColor: clade.color,
            label: clade.label,
            labelDirection: clade.labelDirection,
          },
        ]
      : []
  })
}

const childOrders: Record<
  TreeOrder,
  ((a: HierarchyNode, b: HierarchyNode) => number) | undefined
> = {
  input: undefined,
  branchLength: (a, b) => (a.data.length ?? 1) - (b.data.length ?? 1),
  ladderize: (a, b) => a.value! - b.value!,
  ladderizeReverse: (a, b) => b.value! - a.value!,
}

/**
 * Each node's children put first where they hold a tip `lead` names, by the
 * earliest-named tip each holds. The children holding none keep their order
 * after them, so the tree rotates towards `lead` as far as its clades allow.
 */
function rotateTowards(hier: HierarchyNode, lead: readonly string[]) {
  const rank = new Map(lead.map((name, i) => [name, i]))
  const first = new Map<HierarchyNode, number>()
  for (const node of descendants(hier).toReversed()) {
    first.set(
      node,
      node.children
        ? node.children.reduce(
            (min, child) => Math.min(min, first.get(child)!),
            Infinity,
          )
        : (rank.get(node.data.name) ?? Infinity),
    )
  }
  sort(hier, (a, b) => compareRanks(first.get(a)!, first.get(b)!))
}

/**
 * Takes a tip out of the tree under `root`, and each ancestor it leaves with
 * no children, which has no row to sit at
 */
function removeTip(tip: HierarchyNode, root: HierarchyNode) {
  let node = tip
  while (node !== root && node.parent?.children) {
    const { parent } = node
    const rest = parent.children!.filter(child => child !== node)
    parent.children = rest
    if (rest.length > 0) {
      return
    }
    node = parent
  }
}

/**
 * The tree with the display transforms applied: leaf counts summed, children
 * put in `order`, then rotated towards the tips `lead` names, and each
 * `rotated` node's reversed, `showOnly` taken as the new root, and each
 * `collapsed` clade folded and `collapsed` tip taken out. The overview builds
 * the same tree without the focus, so it shows the focused subtree inside the
 * whole.
 */
export function buildTreeRoot(
  tree: NodeWithIds,
  {
    collapsed,
    rotated,
    order,
    lead = [],
    showOnly,
  }: {
    collapsed: readonly string[]
    rotated: readonly string[]
    order: TreeOrder
    lead?: readonly string[]
    showOnly?: string
  },
) {
  let hier = hierarchy(tree, d => d.children)
  hierarchySum(hier, d => (d.children.length > 0 ? 0 : 1))
  const compare = childOrders[order]
  if (compare) {
    sort(hier, compare)
  }
  if (lead.length > 0) {
    rotateTowards(hier, lead)
  }
  if (rotated.length > 0) {
    const flip = new Set(rotated)
    forEachDescendant(hier, n => {
      if (flip.has(n.data.id)) {
        n.children?.reverse()
      }
    })
  }

  if (showOnly) {
    const res = find(hier, n => n.data.id === showOnly)
    if (res) {
      hier = res
    }
  }

  for (const collapsedId of collapsed) {
    const node = find(hier, n => n.data.id === collapsedId)
    if (node) {
      if (node.children) {
        collapse(node)
      } else {
        removeTip(node, hier)
      }
    }
  }

  return hier
}

/**
 * The node whose branch an outgroup roots the tree on: the outgroup's most
 * recent common ancestor, or the rest of the tips' where that ancestor is the
 * root, since the outgroup then straddles the root and the branch above the
 * other side is the same branch of the unrooted tree.
 */
export function outgroupNode(root: HierarchyNode, outgroup: string[]) {
  const index = leafIndex(root)
  const node = mrca(root, outgroup, index)
  if (node !== root) {
    return node
  }
  const out = new Set(outgroup)
  const rest = leaves(root)
    .map(n => n.data.name)
    .filter(name => !out.has(name))
  const other = mrca(root, rest, index)
  return other === root ? undefined : other
}

/**
 * `tree` rerooted as `rows.tree.root` asks, with fresh path ids. The ids of the tree
 * as written become names on unnamed nodes, and a rerooting would carry them
 * along as labels, so they come off first.
 */
export function rootTree(tree: NodeWithIds, root: TreeRoot) {
  const plain = new Map<NodeWithIds, NewickNode>()
  for (const node of preorder(tree).toReversed()) {
    plain.set(node, {
      name: node.name === node.id ? undefined : node.name,
      length: node.length,
      children: node.children.map(c => plain.get(c)!),
    })
  }
  const input = plain.get(tree)!
  if (root === 'midpoint') {
    return generateNodeIds(midpointRoot(input))
  }
  const target = outgroupNode(
    hierarchy(tree, d => d.children),
    root.outgroup,
  )
  return target
    ? generateNodeIds(rerootTree(input, plain.get(target.data)!))
    : tree
}

// the inclusive tip indices a node covers, from its xMin/xMax in a layout one
// row per tip
export function tipRange(node: HierarchyNode): [number, number] {
  return [Math.round(node.xMin! - 0.5), Math.round(node.xMax! - 0.5)]
}

/**
 * The value an internal node gives a `nodes.encoding.color` field. Its one field is
 * `support`, the label a Newick file writes after the node's closing paren,
 * `95` in `((A,B)95,C);`, which msa-parsers reads as the node's name.
 * `generateNodeIds` names an unlabelled node by its id, so that node has none.
 */
export function nodeField(node: NodeWithIds, field: string) {
  return field === 'support' &&
    node.children.length > 0 &&
    node.name !== node.id
    ? node.name
    : undefined
}
