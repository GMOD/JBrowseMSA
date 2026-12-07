// @vitest-environment jsdom
import { beforeAll, expect, test } from 'vitest'

import MSAModelF from '../../model.ts'
import { drawTreeOverview, treeOverviewImage } from './renderTreeOverview.ts'

import type { RenderCtx } from '../renderCtx.ts'
import type { Theme } from '@mui/material'

const theme = {
  palette: {
    text: { primary: '#000000', secondary: '#888888', disabled: '#bbbbbb' },
  },
} as Theme

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = function () {
    return {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      font: '12px sans-serif',
      measureText: (t: string) => ({ width: t.length * 7 }),
      scale: () => {},
      clearRect: () => {},
      fillRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
    } as unknown as CanvasRenderingContext2D
  } as unknown as typeof HTMLCanvasElement.prototype.getContext
})

// counts the calls the cull is about: one moveTo per branch that gets drawn
function countingCtx() {
  const calls = { moveTo: 0, fillRect: 0 }
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    beginPath: () => {},
    stroke: () => {},
    lineTo: () => {},
    strokeRect: () => {},
    moveTo: () => {
      calls.moveTo++
    },
    fillRect: () => {
      calls.fillRect++
    },
  } as unknown as RenderCtx
  return { ctx, calls }
}

function makeModel(tree: string) {
  const model = MSAModelF().create({
    type: 'MsaView',
    data: { tree },
    overview: { show: true },
  })
  model.setWidth(800)
  return model
}

const imageArgs = { theme, width: 400, height: 120, scale: 2 }

test('the offscreen tree is drawn once and kept', () => {
  const model = makeModel('((A,B),(C,D));')
  const first = treeOverviewImage({ model, ...imageArgs })
  expect(first).toBeDefined()
  expect(treeOverviewImage({ model, ...imageArgs })).toBe(first)
})

test('collapsing a clade rebuilds it', () => {
  const model = makeModel('((A,B),(C,D));')
  const first = treeOverviewImage({ model, ...imageArgs })
  model.toggleCollapsed(model.treeOverviewHit(10)!.id)

  const second = treeOverviewImage({ model, ...imageArgs })
  expect(second).toBeDefined()
  expect(second).not.toBe(first)
  expect(treeOverviewImage({ model, ...imageArgs })).toBe(second)
})

test('rotating a node, reordering or rerooting rebuilds it', () => {
  const model = makeModel('((A:1,B:2):1,(C:1,D:5):1);')
  const first = treeOverviewImage({ model, ...imageArgs })
  model.toggleRotated(model.treeOverviewHit(10)!.id)
  const rotated = treeOverviewImage({ model, ...imageArgs })
  expect(rotated).not.toBe(first)

  model.setTreeOrder('ladderize')
  const ordered = treeOverviewImage({ model, ...imageArgs })
  expect(ordered).not.toBe(rotated)

  model.setTreeRoot('midpoint')
  expect(treeOverviewImage({ model, ...imageArgs })).not.toBe(ordered)
})

test('a resize rebuilds it', () => {
  const model = makeModel('((A,B),(C,D));')
  const first = treeOverviewImage({ model, ...imageArgs })
  expect(treeOverviewImage({ model, ...imageArgs, height: 60 })).not.toBe(first)
})

// A balanced tree where each level's branches are half the length of the one
// above it, so the deep ones land inside the pixel their parent already covers.
// The 230k-tip COVID tree in the import form has the same shape.
function packedTree(depth: number) {
  let nodes = Array.from({ length: 2 ** depth }, (_, i) => `s${i}`)
  let length = 1
  while (nodes.length > 1) {
    const next: string[] = []
    for (let i = 0; i < nodes.length; i += 2) {
      next.push(`(${nodes[i]}:${length},${nodes[i + 1]}:${length})`)
    }
    nodes = next
    length *= 2
  }
  return `${nodes[0]!};`
}

test('a branch inside the pixel its parent covers is not drawn', () => {
  const model = makeModel(packedTree(14))
  expect(model.treeOverviewLayout!.numTips).toBe(16_384)

  const { ctx, calls } = countingCtx()
  drawTreeOverview({ model, ctx, theme, width: 400, height: 120 })

  // 32766 branches, of which 510 move a pixel in the 400x120 band: the levels
  // below that all land on the pixel their parent covers. A deeper tree adds
  // only levels below the pixel, so 262,144 tips draw the same 510
  expect(calls.moveTo).toBeGreaterThan(100)
  expect(calls.moveTo).toBeLessThan(5000)
})

// records each fill with its color, and the right-most x a branch reaches
function recordingCtx() {
  const fills: { color: string; x: number; y: number; w: number; h: number }[] =
    []
  let right = 0
  let fillStyle = ''
  const reach = (x: number) => {
    right = Math.max(right, x)
  }
  const ctx = {
    get fillStyle() {
      return fillStyle
    },
    set fillStyle(color: string) {
      fillStyle = color
    },
    strokeStyle: '',
    beginPath: () => {},
    stroke: () => {},
    strokeRect: () => {},
    moveTo: reach,
    lineTo: reach,
    fillRect: (x: number, y: number, w: number, h: number) => {
      fills.push({ color: fillStyle, x, y, w, h })
    },
  } as unknown as RenderCtx
  return { ctx, fills, right: () => right }
}

test('a clade band fills its rows behind the tree, and an op draws nothing', () => {
  const model = makeModel('((A,B),(C,D));')
  model.setClades([
    { mrca: ['C', 'D'], tips: 2, mark: 'band', color: '#ff0000' },
    { mrca: ['A', 'B'], tips: 2, op: 'rotate' },
  ])

  const { ctx, fills, right } = recordingCtx()
  drawTreeOverview({ model, ctx, theme, width: 400, height: 120 })
  expect(fills).toHaveLength(1)
  expect(fills[0]).toMatchObject({ x: 0, w: 400 })
  expect(fills[0]!.y).toBeGreaterThanOrEqual(59)
  expect(right()).toBeCloseTo(399)
})

test('a bracket draws its bar in a column at the right, beside the tree', () => {
  const model = makeModel('((A,B),(C,D));')
  model.setClades([
    { mrca: ['A', 'B'], tips: 2, mark: 'bracket', color: '#1d4ed8' },
    { mrca: ['C', 'D'], tips: 2, mark: 'bracket', label: 'II' },
  ])

  const { ctx, fills, right } = recordingCtx()
  drawTreeOverview({ model, ctx, theme, width: 400, height: 120 })
  expect(fills).toEqual([
    { color: '#1d4ed8', x: 392, y: 1, w: 3, h: 59 },
    { color: '#bbbbbb', x: 392, y: 60, w: 3, h: 59 },
  ])
  expect(right()).toBeLessThanOrEqual(392 - 4)
})
