import { letterValue } from '../../columnTrackColor.ts'
import { columnLogoStack } from '../../sequenceLogo.ts'
import { setFontFamily, setFontSize } from '../../setFontSize.ts'
import { contrastTextFn } from '../../util.ts'
import { drawFeatureSpans } from '../msa/drawFeatureSpans.ts'
import { tileColorFn } from '../msa/tileColor.ts'
import { visibleColRange } from '../msa/visibleColRange.ts'
import { cellFillRect } from '../pixelSnap.ts'
import { arcApex, arcMaxSpan } from './arcGeometry.ts'
import { arcPaint } from './arcPaint.ts'
import { featureTrackSource } from './featureTrack.ts'
import {
  highlightLabelFontSize,
  highlightLabelX,
  highlightLaneHeight,
  highlightMarkerHalfWidth,
  opaqueColor,
} from './highlightBands.ts'
import { rulerFontSize, rulerStep } from './rulerTicks.ts'

import type { ColumnCounts } from '../../columnCounts.ts'
import type { MsaViewModel } from '../../model.ts'
import type { Arc, BasicTrack, ColumnSpan, HighlightBand } from '../../types.ts'
import type { RenderCtx } from '../renderCtx.ts'
import type { RulerTick } from './rulerTicks.ts'
import type { Theme } from '@mui/material'

// `values` are each bar's fraction of the track height, and `colors` the color
// of each bar where a scale colors it, `color` where it leaves one unset. A
// bar `hidden` marks, its value hidden through the legend, draws nothing.
function drawConservationBars({
  ctx,
  values,
  colors,
  hidden,
  color,
  colWidth,
  trackHeight,
  offsetX,
  blockSize,
}: {
  ctx: RenderCtx
  values: number[]
  colors?: readonly (string | undefined)[]
  hidden?: readonly boolean[]
  color: string
  colWidth: number
  trackHeight: number
  offsetX: number
  blockSize: number
}) {
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: blockSize,
    colWidth,
  })

  const fillCell = cellFillRect(ctx)
  ctx.fillStyle = color
  for (let i = xStart; i < xEnd && i < values.length; i++) {
    if (!hidden?.[i]) {
      const value = values[i]!
      const barHeight = value * trackHeight
      const x = i * colWidth
      if (colors) {
        ctx.fillStyle = colors[i] ?? color
      }
      fillCell(x, trackHeight - barHeight, colWidth, barHeight)
    }
  }
}

// one cell per visible column, the full track height, in the color a scale
// gives its value; a column with no color draws nothing
function drawRect({
  ctx,
  colors,
  colWidth,
  trackHeight,
  offsetX,
  blockSize,
}: {
  ctx: RenderCtx
  colors: readonly (string | undefined)[]
  colWidth: number
  trackHeight: number
  offsetX: number
  blockSize: number
}) {
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: blockSize,
    colWidth,
  })
  const fillCell = cellFillRect(ctx)
  for (let i = xStart; i < xEnd && i < colors.length; i++) {
    const color = colors[i]
    if (color !== undefined) {
      ctx.fillStyle = color
      fillCell(i * colWidth, 0, colWidth, trackHeight)
    }
  }
}

// bar-track values are model getters, off the plain track object, so the canvas
// autorun stays reactive
export function barTrackValues(model: MsaViewModel, trackId: string) {
  const supplied = model.columnTrackContent.get(trackId)?.values
  if (supplied) {
    return supplied
  }
  return trackId === 'property-conservation'
    ? model.propertyConservation
    : model.conservation
}

// An arc strokes in the color `strokeOf` gives it, and one `hidden` names draws
// nothing
function drawArcs({
  ctx,
  arcs,
  strokeOf,
  hidden,
  colWidth,
  trackHeight,
  offsetX,
  blockSize,
}: {
  ctx: RenderCtx
  arcs: Arc[] | undefined
  strokeOf: (arc: Arc) => string
  hidden?: (arc: Arc) => boolean
  colWidth: number
  trackHeight: number
  offsetX: number
  blockSize: number
}) {
  if (!arcs?.length) {
    return
  }
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: blockSize,
    colWidth,
  })
  const maxSpan = arcMaxSpan(arcs)
  ctx.lineWidth = 1
  for (const arc of arcs) {
    // an arc that spans the block draws even though neither foot is inside it
    if (arc.end >= xStart && arc.start <= xEnd && !hidden?.(arc)) {
      const x1 = (arc.start + 0.5) * colWidth
      const x2 = (arc.end + 0.5) * colWidth
      const apex = arcApex(arc, maxSpan, trackHeight)
      ctx.strokeStyle = strokeOf(arc)
      ctx.beginPath()
      ctx.moveTo(x1, trackHeight)
      ctx.quadraticCurveTo(
        (x1 + x2) / 2,
        trackHeight - 2 * apex,
        x2,
        trackHeight,
      )
      ctx.stroke()
    }
  }
}

// a letter `hiddenLetter` names, its value hidden through the legend, draws
// neither its cell nor itself
function drawTextTrackContent({
  ctx,
  data,
  colorAt,
  hiddenLetter,
  contrastText,
  fillsCells,
  drawLetters,
  colWidth,
  rowHeight,
  offsetX,
  blockSize,
}: {
  ctx: RenderCtx
  data: string | undefined
  colorAt: (col: number, letter: string) => string | undefined
  hiddenLetter?: (letter: string) => boolean
  contrastText: (color: string | undefined) => string
  fillsCells: boolean
  drawLetters: boolean
  colWidth: number
  rowHeight: number
  offsetX: number
  blockSize: number
}) {
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: blockSize,
    colWidth,
  })
  const str = data?.slice(xStart, xEnd) ?? ''
  const fillCell = cellFillRect(ctx)

  for (let i = 0; i < str.length; i++) {
    const letter = str[i]!
    if (!hiddenLetter?.(letter)) {
      const col = xStart + i
      const fill = fillsCells ? colorAt(col, letter) : undefined
      const x = col * colWidth
      if (fill) {
        ctx.fillStyle = fill
        fillCell(x, 0, colWidth, rowHeight)
      }
      if (drawLetters) {
        ctx.fillStyle = contrastText(fill)
        ctx.fillText(letter, x + colWidth / 2, rowHeight / 2)
      }
    }
  }
}

// The 0-based visible columns in [xStart, end) to label, given each one's
// 1-based file column number: the first visible column, then each column whose
// number reaches a new multiple of the step, which is every step-th column
// where none are hidden. A column within half a step of an earlier such column
// stays unlabeled, so the labels stay apart across hidden columns, and column
// 1 and the first multiple clear each other.
export function rulerCols(
  xStart: number,
  end: number,
  colWidth: number,
  fileColumn = (col: number) => col + 1,
) {
  const step = rulerStep(colWidth)
  const guard = Math.ceil(step / 2)
  const crosses = (col: number) =>
    col === 0 ||
    Math.floor(fileColumn(col) / step) > Math.floor(fileColumn(col - 1) / step)
  const crossedJustBefore = (col: number) => {
    for (let prev = col - 1; prev > col - guard && prev >= 0; prev--) {
      if (crosses(prev)) {
        return true
      }
    }
    return false
  }
  const cols = []
  for (let col = Math.max(0, xStart); col < end; col++) {
    if (crosses(col) && !crossedJustBefore(col)) {
      cols.push(col)
    }
  }
  return cols
}

const TICK_HEIGHT = 4

/**
 * Where a ruler label centred on its tick draws, moved in from the alignment's
 * edge where it would run off the first or last column
 */
function rulerLabelX(
  ctx: RenderCtx,
  label: string,
  x: number,
  alignmentWidth: number,
) {
  const half = ctx.measureText(label).width / 2
  return Math.max(half, Math.min(x, alignmentWidth - half))
}

function drawColumnRuler({
  ctx,
  numColumns,
  fileColumn,
  label,
  textColor,
  colWidth,
  trackHeight,
  offsetX,
  blockSize,
  fontSize = rulerFontSize,
}: {
  ctx: RenderCtx
  numColumns: number
  fileColumn: (col: number) => number
  label: (col: number) => string | undefined
  textColor: string
  colWidth: number
  trackHeight: number
  offsetX: number
  blockSize: number
  fontSize?: number
}) {
  setFontSize(ctx, fontSize)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = textColor
  ctx.strokeStyle = textColor
  ctx.lineWidth = 1

  // the columns whose label reaches into the block, so a label straddling two
  // blocks draws whole across them; no label is wider than the last column's
  // file number
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: blockSize,
    colWidth,
  })
  const widest = ctx.measureText(
    `${fileColumn(Math.max(0, numColumns - 1))}`,
  ).width
  const reachCols = Math.ceil(widest / 2 / colWidth)
  const start = Math.max(0, xStart - reachCols)
  const end = Math.min(xEnd + reachCols, numColumns)

  for (const col of rulerCols(start, end, colWidth, fileColumn)) {
    const text = label(col)
    if (text === undefined) {
      continue
    }
    const x = (col + 0.5) * colWidth
    ctx.fillText(
      text,
      rulerLabelX(ctx, text, x, numColumns * colWidth),
      trackHeight - TICK_HEIGHT - 2,
    )
    ctx.beginPath()
    ctx.moveTo(x, trackHeight - TICK_HEIGHT)
    ctx.lineTo(x, trackHeight)
    ctx.stroke()
  }
}

// The ticks whose label reaches into the block, so a label straddling two
// blocks draws whole across them
function drawCoordinateRuler({
  ctx,
  ticks,
  labelWidth,
  textColor,
  colWidth,
  trackHeight,
  offsetX,
  blockSize,
  fontSize = rulerFontSize,
}: {
  ctx: RenderCtx
  ticks: RulerTick[]
  labelWidth: number
  textColor: string
  colWidth: number
  trackHeight: number
  offsetX: number
  blockSize: number
  fontSize?: number
}) {
  setFontSize(ctx, fontSize)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = textColor
  ctx.strokeStyle = textColor
  ctx.lineWidth = 1
  const reach = labelWidth / 2
  for (const { col, label, labelX } of ticks) {
    const x = (col + 0.5) * colWidth
    if (labelX + reach >= offsetX && labelX - reach <= offsetX + blockSize) {
      ctx.fillText(label, labelX, trackHeight - TICK_HEIGHT - 2)
      ctx.beginPath()
      ctx.moveTo(x, trackHeight - TICK_HEIGHT)
      ctx.lineTo(x, trackHeight)
      ctx.stroke()
    }
  }
}

// Cap height as a fraction of the font size, within a percent or two for the
// sans-serif faces both backends use. `measureText` reports no vertical box in
// the SVG export backend, so one constant ratio scales every logo letter, and
// the slices sum to the stack height.
const CAP_HEIGHT_RATIO = 0.72
const MIN_LETTER_PX = 3

function drawSequenceLogo({
  ctx,
  colStats,
  colorScheme,
  maxBits,
  textColor,
  colWidth,
  trackHeight,
  offsetX,
  blockSize,
}: {
  ctx: RenderCtx
  colStats: ColumnCounts
  colorScheme: Record<string, string>
  maxBits: number
  textColor: string
  colWidth: number
  trackHeight: number
  offsetX: number
  blockSize: number
}) {
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: blockSize,
    colWidth,
  })
  const end = Math.min(xEnd, colStats.numColumns)

  // one reference font size for the block; each letter's transform scales it to
  // a height proportional to its frequency
  const referenceFontSize = trackHeight
  setFontSize(ctx, referenceFontSize)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const capHeight = referenceFontSize * CAP_HEIGHT_RATIO

  for (let col = xStart; col < end; col++) {
    const stack = columnLogoStack(colStats, col, maxBits)
    if (stack.length === 0) {
      continue
    }
    const x = col * colWidth
    // the stack is ascending, so the tallest letter lands on top
    let bottom = trackHeight
    for (const { letter, bits } of stack) {
      const h = (bits / maxBits) * trackHeight
      if (h < MIN_LETTER_PX) {
        bottom -= h
        continue
      }
      const width = ctx.measureText(letter).width
      if (width === 0) {
        bottom -= h
        continue
      }
      ctx.fillStyle = colorScheme[letter] ?? textColor
      ctx.save()
      // land the glyph's baseline on the bottom of its slice, then stretch it to
      // fill the slice vertically and the column horizontally
      ctx.translate(x, bottom)
      ctx.scale(colWidth / width, h / capHeight)
      ctx.fillText(letter, 0, 0)
      ctx.restore()
      bottom -= h
    }
  }
}

function drawHighlightBrackets({
  ctx,
  bands,
  hovered,
  defaultColor,
  colWidth,
  offsetX,
  blockSize,
  viewLeft,
  labelSize = highlightLabelFontSize,
}: {
  ctx: RenderCtx
  bands: HighlightBand[]
  hovered?: string
  defaultColor: string
  colWidth: number
  offsetX: number
  blockSize: number
  viewLeft: number
  labelSize?: number
}) {
  ctx.textAlign = 'start'
  ctx.textBaseline = 'alphabetic'
  for (const band of bands) {
    const { key, startCol, endCol, nextStartCol, lane, label, color } = band
    const x0 = startCol * colWidth
    const reach =
      nextStartCol === undefined ? Infinity : nextStartCol * colWidth
    if (
      reach < offsetX ||
      x0 - highlightMarkerHalfWidth > offsetX + blockSize
    ) {
      continue
    }
    const isHovered = key === hovered
    const ink = color ? opaqueColor(color) : defaultColor
    const barY = (lane + 1) * highlightLaneHeight - 3
    ctx.strokeStyle = ink
    ctx.fillStyle = ink
    ctx.lineWidth = isHovered ? 2.5 : 1.5
    ctx.beginPath()
    if (startCol === endCol) {
      const mid = x0 + colWidth / 2
      ctx.moveTo(mid - highlightMarkerHalfWidth, barY - 7)
      ctx.lineTo(mid + highlightMarkerHalfWidth, barY - 7)
      ctx.lineTo(mid, barY)
      ctx.closePath()
      ctx.fill()
    } else {
      const x1 = (endCol + 1) * colWidth
      ctx.moveTo(x0 + 0.75, barY - 6)
      ctx.lineTo(x0 + 0.75, barY)
      ctx.lineTo(x1 - 0.75, barY)
      ctx.lineTo(x1 - 0.75, barY - 6)
      ctx.stroke()
    }
    if (label) {
      setFontSize(ctx, labelSize, isHovered)
      const x = highlightLabelX({
        band,
        labelWidth: ctx.measureText(label).width,
        colWidth,
        viewLeft,
      })
      if (x !== undefined) {
        ctx.fillText(label, x, barY - 3)
      }
    }
  }
}

/**
 * Draw one track's content into a block of the alignment's column space, at
 * `offsetY` within the ctx. Owns the transform, so the live canvas blocks and
 * the SVG export draw into the same coordinate space. A new track kind needs a
 * `kind`, a draw function above, and a case here.
 */
export function drawTrackBlock({
  model,
  ctx,
  track,
  offsetX,
  offsetY = 0,
  theme,
  blockSizeXOverride,
  highResScaleFactorOverride,
  viewLeft,
  hoveredHighlight,
}: {
  model: MsaViewModel
  ctx: RenderCtx
  track: BasicTrack
  offsetX: number
  offsetY?: number
  theme: Theme
  blockSizeXOverride?: number
  highResScaleFactorOverride?: number
  // the content x at the visible left edge, where a scrolled-off highlight
  // keeps its label
  viewLeft?: number
  // the highlight bracket to draw as hovered; the live strip passes the
  // pointer's, and an export none
  hoveredHighlight?: string
}) {
  // an autorun tracks every model read here, so each kind reads only what it
  // draws and a vertical zoom leaves the bar and arc canvases alone
  const { blockSize, colWidth, highResScaleFactor } = model
  setFontFamily(ctx, model.fontFace.family)
  const {
    id,
    kind,
    height: trackHeight,
    barColor,
    arcs,
    customColorScheme,
    data,
  } = track.model
  const blockSizeX = blockSizeXOverride ?? blockSize
  const k = highResScaleFactorOverride ?? highResScaleFactor
  const textColor = theme.palette.text.primary

  ctx.resetTransform()
  ctx.scale(k, k)
  ctx.translate(-offsetX, offsetY)

  switch (kind) {
    case 'bar': {
      drawConservationBars({
        ctx,
        values: barTrackValues(model, id),
        colors: model.columnTrackColors.get(id)?.columns,
        hidden: model.columnTrackColors.get(id)?.hiddenColumns,
        color: barColor ?? 'gray',
        colWidth,
        trackHeight,
        offsetX,
        blockSize: blockSizeX,
      })
      break
    }
    case 'link': {
      drawArcs({
        ctx,
        arcs,
        ...arcPaint(model, track, theme),
        colWidth,
        trackHeight,
        offsetX,
        blockSize: blockSizeX,
      })
      break
    }
    case 'logo': {
      drawSequenceLogo({
        ctx,
        colStats: model.colStats,
        colorScheme: model.colorScheme,
        maxBits: model.alphabetMaxBits,
        textColor,
        colWidth,
        trackHeight,
        offsetX,
        blockSize: blockSizeX,
      })
      break
    }
    case 'ruler': {
      const { relativeTo, numColumns, coordinateRuler } = model
      const fileColumn = (col: number) => model.visibleColToGlobalCol(col) + 1
      if (coordinateRuler) {
        drawCoordinateRuler({
          ctx,
          ...coordinateRuler,
          textColor,
          colWidth,
          trackHeight,
          offsetX,
          blockSize: blockSizeX,
          fontSize: model.textSize('small', rulerFontSize),
        })
      } else {
        drawColumnRuler({
          ctx,
          numColumns,
          fileColumn,
          // with relativeTo set, number by the reference row's residues
          label: relativeTo
            ? col => {
                const pos = model.visibleColToSeqPosOneBased(relativeTo, col)
                return pos === undefined ? undefined : `${pos}`
              }
            : col => `${fileColumn(col)}`,
          textColor,
          colWidth,
          trackHeight,
          offsetX,
          blockSize: blockSizeX,
          fontSize: model.textSize('small', rulerFontSize),
        })
      }
      break
    }
    case 'rect': {
      drawRect({
        ctx,
        colors: model.columnTrackColors.get(id)?.columns ?? [],
        colWidth,
        trackHeight,
        offsetX,
        blockSize: blockSizeX,
      })
      break
    }
    case 'features': {
      const source = featureTrackSource(model, track)
      if (source) {
        ctx.lineWidth = 1
        drawFeatureSpans<ColumnSpan>({
          ctx,
          ...source,
          contrastText: contrastTextFn(theme),
          family: model.fontFace.family,
          xMin: offsetX,
          xMax: offsetX + blockSizeX,
        })
      }
      break
    }
    case 'highlights': {
      drawHighlightBrackets({
        ctx,
        bands: track.model.bands ?? [],
        hovered: hoveredHighlight,
        defaultColor: theme.palette.text.secondary,
        labelSize: model.textSize('base', highlightLabelFontSize),
        colWidth,
        offsetX,
        blockSize: blockSizeX,
        viewLeft: viewLeft ?? offsetX,
      })
      break
    }
    case 'text':
    case 'reference': {
      const { fontSize, rowHeight, showMsaLetters } = model
      const colors = model.columnTrackColors.get(id)
      const scheme = colors?.letters ?? customColorScheme ?? model.colorScheme
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      setFontSize(ctx, fontSize)
      drawTextTrackContent({
        ctx,
        data,
        // the reference row takes its colors from the alignment's own
        // scheme, per column under a dynamic one
        colorAt:
          kind === 'reference'
            ? tileColorFn(model)
            : (_col, letter) => scheme[letter.toUpperCase()],
        hiddenLetter: colors
          ? letter => colors.isHidden(letterValue(letter))
          : undefined,
        contrastText: contrastTextFn(theme),
        fillsCells: !!model.resolvedResidues.fill,
        drawLetters: showMsaLetters,
        colWidth,
        rowHeight,
        offsetX,
        blockSize: blockSizeX,
      })
      break
    }
  }

  ctx.resetTransform()
}

/**
 * Every turned-on track stacked top to bottom, for the SVG export. The live
 * view draws the same content one canvas block at a time in TrackBlocks.
 */
export function renderAllTracks({
  model,
  ctx,
  offsetX,
  theme,
  blockSizeXOverride,
  highResScaleFactorOverride,
}: {
  model: MsaViewModel
  ctx: RenderCtx
  offsetX: number
  theme: Theme
  blockSizeXOverride?: number
  highResScaleFactorOverride?: number
}) {
  let currentY = 0
  for (const track of model.shownTracks) {
    drawTrackBlock({
      model,
      ctx,
      track,
      offsetX,
      offsetY: currentY,
      theme,
      blockSizeXOverride,
      highResScaleFactorOverride,
      viewLeft: offsetX,
    })
    currentY += track.model.height
  }
}
