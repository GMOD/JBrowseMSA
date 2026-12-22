import { describe, expect, test } from 'vitest'

import { layoutTree, leaves } from './hierarchy.ts'
import { buildTreeRoot } from './treeDisplay.ts'

import type { NodeWithIds } from './types.ts'

function buildRoot(tree: NodeWithIds, collapsed: string[], showOnly?: string) {
  return buildTreeRoot(tree, {
    collapsed,
    rotated: [],
    order: 'branchLength',
    showOnly,
  })
}

function simpleTree(): NodeWithIds {
  return {
    id: 'root',
    name: 'root',
    children: [
      {
        id: 'clade1',
        name: 'clade1',
        children: [
          { id: 'seq1', name: 'seq1', children: [] },
          { id: 'seq2', name: 'seq2', children: [] },
        ],
      },
      {
        id: 'clade2',
        name: 'clade2',
        children: [
          { id: 'seq3', name: 'seq3', children: [] },
          { id: 'seq4', name: 'seq4', children: [] },
        ],
      },
    ],
  }
}

describe('collapse', () => {
  test('no collapsed nodes returns all leaves', () => {
    const root = buildRoot(simpleTree(), [])
    expect(leaves(root).map(n => n.data.name)).toEqual([
      'seq1',
      'seq2',
      'seq3',
      'seq4',
    ])
  })

  test('collapsing a branch hides its children', () => {
    const root = buildRoot(simpleTree(), ['clade1'])
    const l = leaves(root).map(n => n.data.name)
    expect(l).toEqual(['clade1', 'seq3', 'seq4'])
  })

  test('collapsing a leaf node removes it', () => {
    const root = buildRoot(simpleTree(), ['seq2'])
    const l = leaves(root).map(n => n.data.name)
    expect(l).toEqual(['seq1', 'seq3', 'seq4'])
  })

  test('collapsing multiple leaves', () => {
    const root = buildRoot(simpleTree(), ['seq1', 'seq4'])
    const l = leaves(root).map(n => n.data.name)
    expect(l).toEqual(['seq2', 'seq3'])
  })

  test('collapsing a branch and a leaf in another branch', () => {
    const root = buildRoot(simpleTree(), ['clade1', 'seq3'])
    const l = leaves(root).map(n => n.data.name)
    expect(l).toEqual(['clade1', 'seq4'])
  })

  test('collapsing nonexistent id is a no-op', () => {
    const root = buildRoot(simpleTree(), ['doesnotexist'])
    expect(leaves(root).map(n => n.data.name)).toEqual([
      'seq1',
      'seq2',
      'seq3',
      'seq4',
    ])
  })

  test('showOnly focuses on a subtree', () => {
    const root = buildRoot(simpleTree(), [], 'clade2')
    expect(leaves(root).map(n => n.data.name)).toEqual(['seq3', 'seq4'])
  })

  test('showOnly + collapse within subtree', () => {
    const root = buildRoot(simpleTree(), ['seq3'], 'clade2')
    expect(leaves(root).map(n => n.data.name)).toEqual(['seq4'])
  })

  test('hiding every tip of a clade takes the clade out, so the rest keeps its rows', () => {
    const root = buildRoot(simpleTree(), ['seq1', 'seq2'])
    expect(leaves(root).map(n => n.data.name)).toEqual(['seq3', 'seq4'])
    const layout = layoutTree(root, { rowHeight: 10, treeWidth: 100 })
    expect(layout.root.x).toBe(10)
    expect([layout.root.xMin, layout.root.xMax]).toEqual([5, 15])
  })

  test('hiding every tip leaves a root with no rows', () => {
    for (const showOnly of [undefined, 'clade2']) {
      const root = buildRoot(
        simpleTree(),
        ['seq1', 'seq2', 'seq3', 'seq4'],
        showOnly,
      )
      const layout = layoutTree(root, { rowHeight: 10, treeWidth: 100 })
      expect(layout.leaves).toEqual([])
      expect(layout.root.x).toBe(0)
    }
  })
})
