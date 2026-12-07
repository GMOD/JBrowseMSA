import { colord } from 'colord'

import type { HighlightBand, ResolvedHighlight } from '../../types.ts'

export const highlightLaneHeight = 18
export const highlightLabelFontSize = 11
const labelInset = 4
// half the width of the triangle a single-residue highlight draws as
export const highlightMarkerHalfWidth = 4
// the lanes a label may open; past them a bracket packs by its span alone and
// a label that would run into the next bracket is left to the tooltip
export const maxHighlightLabelLanes = 4
// the share a label widens by when hovered, which draws it bold
const boldWidening = 1.1

export function highlightTrackHeight(bands: HighlightBand[]) {
  const lanes = Math.max(0, ...bands.map(b => b.lane + 1))
  return lanes * highlightLaneHeight + 2
}

/**
 * A highlight color drawn as a line or as text. Highlight colors are written
 * as fills, often a 15% wash, which as a 1px outline or a label is invisible.
 */
export function opaqueColor(color: string) {
  const parsed = colord(color)
  return parsed.isValid() ? parsed.alpha(1).toRgbString() : color
}

/**
 * The px a bracket covers at `colWidth`: its marker or bar, and with
 * `labelWidth` the label where highlightLabelX puts it unscrolled, which is
 * as far right as it ever draws
 */
function bandExtent(
  band: Omit<HighlightBand, 'lane'>,
  colWidth: number,
  labelWidth?: number,
) {
  const { startCol, endCol } = band
  const single = startCol === endCol
  const pad = single ? highlightMarkerHalfWidth : 0
  const left = startCol * colWidth - pad
  const right = (endCol + 1) * colWidth + pad
  const labelX =
    labelWidth === undefined
      ? undefined
      : highlightLabelX({
          band: { ...band, nextStartCol: undefined, lane: 0 },
          labelWidth,
          colWidth,
          viewLeft: -Infinity,
        })
  return {
    left,
    right:
      labelX === undefined || labelWidth === undefined
        ? right
        : Math.max(right, labelX + labelWidth + labelInset),
  }
}

/**
 * The bracket-mark highlights as bands packed into lanes at `colWidth`, left
 * to right, each in the first lane where it and its label clear the bracket
 * before. A label that clears no lane opens one, up to
 * maxHighlightLabelLanes; past that the bracket packs by its span alone, and
 * its label, if it would run into the next bracket, is left to the tooltip.
 * The strip's height follows the zoom, since a label keeps its width in px as
 * the columns narrow. `labelWidth` measures a label at the strip's font.
 */
export function packHighlightBands(
  highlights: ResolvedHighlight[],
  colWidth: number,
  labelWidth: (label: string) => number,
) {
  const spans = highlights.flatMap(
    ({ startCol, endCol, label, color, mark, key }) =>
      startCol === undefined || endCol === undefined || mark !== 'bracket'
        ? []
        : [{ key, startCol, endCol, label, color }],
  )
  const laneEnds: number[] = []
  const laneSpanEnds: number[] = []
  const lanes = new Array<number>(spans.length)
  const byStart = spans
    .map((_, i) => i)
    .toSorted((a, b) => spans[a]!.startCol - spans[b]!.startCol)
  for (const i of byStart) {
    const span = spans[i]!
    const labeled = bandExtent(
      span,
      colWidth,
      span.label ? labelWidth(span.label) * boldWidening : undefined,
    )
    const bare = bandExtent(span, colWidth)
    const withLabel = laneEnds.findIndex(end => end <= labeled.left)
    const withoutLabel = laneSpanEnds.findIndex(end => end <= bare.left)
    const labelFits =
      withLabel !== -1 || laneEnds.length < maxHighlightLabelLanes
    const found = labelFits ? withLabel : withoutLabel
    const lane = found === -1 ? laneEnds.length : found
    laneEnds[lane] = labeled.right
    laneSpanEnds[lane] = bare.right
    lanes[i] = lane
  }
  return spans.map((span, i) => {
    const lane = lanes[i]!
    const next = spans
      .filter((b, j) => lanes[j] === lane && b.startCol > span.endCol)
      .map(b => b.startCol)
    return {
      ...span,
      lane,
      nextStartCol: next.length > 0 ? Math.min(...next) : undefined,
    }
  })
}

/**
 * Where a band's label starts, or undefined where it does not fit. Inside the
 * bracket, held against the visible left edge while the bracket's start is
 * scrolled off; past the end tick of a bracket narrower than its label, or
 * past the marker of a single residue; and never past the next bracket in the
 * lane.
 */
export function highlightLabelX({
  band: { startCol, endCol, nextStartCol },
  labelWidth,
  colWidth,
  viewLeft,
}: {
  band: HighlightBand
  labelWidth: number
  colWidth: number
  viewLeft: number
}) {
  const x0 = startCol * colWidth
  const x1 = (endCol + 1) * colWidth
  const x =
    startCol === endCol
      ? x0 + colWidth / 2 + highlightMarkerHalfWidth + 2
      : labelWidth + 2 * labelInset > x1 - x0
        ? x1 + labelInset
        : Math.max(
            x0 + labelInset,
            Math.min(viewLeft + labelInset, x1 - labelWidth - labelInset),
          )
  const limit =
    nextStartCol === undefined ? Infinity : nextStartCol * colWidth - labelInset
  return x + labelWidth <= limit ? x : undefined
}

/**
 * The band under a point of the strip, `x` in content pixels and `y` from the
 * strip's top. A single residue's marker is wider than its column, so its
 * hit area is too.
 */
export function bandAt(
  bands: HighlightBand[] | undefined,
  x: number,
  y: number,
  colWidth: number,
) {
  const lane = Math.floor(y / highlightLaneHeight)
  return (bands ?? []).find(b => {
    const pad = b.startCol === b.endCol ? highlightMarkerHalfWidth : 0
    return (
      b.lane === lane &&
      x >= b.startCol * colWidth - pad &&
      x <= (b.endCol + 1) * colWidth + pad
    )
  })
}
