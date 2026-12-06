// @vitest-environment jsdom
import { createJBrowseTheme } from '@jbrowse/core/ui/theme'
import { Context } from '@jbrowse/svgcanvas'
import { expect, test } from 'vitest'

import stateModelFactory from '../../model.ts'
import { installSvgTestEnv } from '../../svgTestUtil.ts'
import { renderMSABlock } from './renderMSABlock.ts'

installSvgTestEnv()

const theme = createJBrowseTheme()
const lineColor = theme.palette.text.secondary
const rowHeight = 20

const msa = ['>ref\nAC--GT', '>read\nA--.GT', '>dots\n..ACGT'].join('\n')

class Recorder extends Context {
  rects: { x: number; y: number; w: number; h: number; fill: unknown }[] = []
  texts: { text: string; x: number; y: number }[] = []
  fillRect(x: number, y: number, w: number, h: number) {
    this.rects.push({ x, y, w, h, fill: this.fillStyle })
    super.fillRect(x, y, w, h)
  }
  fillText(text: string, x: number, y: number) {
    this.texts.push({ text, x, y })
    super.fillText(text, x, y)
  }
}

function draw({
  gapsAsLines,
  colWidth = 20,
  relativeTo,
}: {
  gapsAsLines?: boolean
  colWidth?: number
  relativeTo?: string
}) {
  const model = stateModelFactory().create({
    type: 'MsaView',
    data: { msa },
    residues: { encoding: { fill: { field: 'letter' } } },
    relativeTo,
    gapsAsLines,
  })
  model.setWidth(800)
  model.setColWidth(colWidth)
  model.setRowHeight(rowHeight)
  const ctx = new Recorder(800, 200)
  renderMSABlock({ model, ctx, theme, offsetX: 0, offsetY: 0 })
  const rowOf = (y: number) =>
    model.leaves[Math.floor((y + rowHeight / 2) / rowHeight)]!.data.name
  return {
    model,
    lines: ctx.rects
      .filter(r => r.h === 1)
      .map(r => ({
        row: rowOf(r.y),
        start: r.x / colWidth,
        end: (r.x + r.w) / colWidth,
        fill: r.fill,
      })),
    texts: ctx.texts.map(t => ({
      row: rowOf(t.y - rowHeight / 2),
      col: Math.floor(t.x / colWidth),
      text: t.text,
    })),
  }
}

test('off by default: a gap draws its glyph and no line', () => {
  const { model, lines, texts } = draw({})
  expect(model.gapsAsLines).toBe(false)
  expect(lines).toEqual([])
  expect(texts).toContainEqual({ row: 'read', col: 1, text: '-' })
})

test('on, each run of gaps in a row is one line through the row middle and no glyph', () => {
  const { lines, texts } = draw({ gapsAsLines: true })
  expect(lines).toEqual([
    { row: 'ref', start: 2, end: 4, fill: lineColor },
    { row: 'read', start: 1, end: 3, fill: lineColor },
  ])
  expect(texts.filter(t => t.text === '-')).toEqual([])
})

test('a dot is left as it is', () => {
  const { lines, texts } = draw({ gapsAsLines: true })
  expect(lines.some(l => l.row === 'dots')).toBe(false)
  expect(texts).toContainEqual({ row: 'read', col: 3, text: '.' })
  expect(texts).toContainEqual({ row: 'dots', col: 0, text: '.' })
})

test('the line is drawn where the columns are too narrow for letters', () => {
  const { model, lines, texts } = draw({ gapsAsLines: true, colWidth: 2 })
  expect(model.showMsaLetters).toBe(false)
  expect(texts).toEqual([])
  expect(lines).toEqual([
    { row: 'ref', start: 2, end: 4, fill: lineColor },
    { row: 'read', start: 1, end: 3, fill: lineColor },
  ])
})

test('a gap matching the reference row is a line, and so is the reference row own gap', () => {
  const { lines, texts } = draw({ gapsAsLines: true, relativeTo: 'ref' })
  expect(lines).toEqual([
    { row: 'ref', start: 2, end: 4, fill: lineColor },
    { row: 'read', start: 1, end: 3, fill: lineColor },
  ])
  expect(texts.some(t => t.row === 'read' && t.col === 2)).toBe(false)
  expect(texts).toContainEqual({ row: 'read', col: 0, text: '.' })
})
