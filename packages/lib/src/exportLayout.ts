import { treeScaleBarHeight } from './constants.ts'
import { fittedLegendEntries, withoutHidden } from './legendSpec.ts'

import type { LegendEntry } from './legendSpec.ts'
import type { MsaViewModel, TextStyle } from './model.ts'
import type { Theme } from '@mui/material'

export interface ExportSvgOptions {
  theme: Theme
  includeMinimap?: boolean
  includeTracks?: boolean
  exportType: ExportType
  /** a text style for this export alone, in place of the view's `text` */
  text?: TextStyle
}

/**
 * `entire` draws the whole alignment, `viewport` what is on screen, and
 * `selection` the selected columns across the rows from the first selected to
 * the last
 */
export type ExportType = 'entire' | 'viewport' | 'selection'

// legend geometry, shared by the width calculation and the renderer so the
// reserved column on the right exactly fits the drawn legends
export const LEGEND_PAD = 8
export const LEGEND_ROW_H = 16
export const LEGEND_SWATCH = 12
export const LEGEND_FONT = 12
export const LEGEND_CHAR_W = 7

export const LEGEND_MAX_W = 360
export const LEGEND_GRADIENT_W = 120
export const LEGEND_GRADIENT_H = 10

/**
 * the rows the export draws: the model's legends flattened, less the rows the
 * reader hid, which the figure does not draw, and as many as fit in `room` px
 */
export function exportLegendEntries(model: MsaViewModel, room: number) {
  const metrics = legendMetrics(model)
  return fittedLegendEntries(
    { sections: withoutHidden(model.legends) },
    rows => legendHeight(rows, getLegendWidth(rows, metrics), metrics) <= room,
  )
}

/**
 * The sizes the exported legend draws at and how it measures its text. With
 * no `text` on the view, the LEGEND_ constants and LEGEND_CHAR_W a character;
 * under a text style, items at the small role and titles at the base, rows
 * scaled with the base, and widths measured in its family.
 */
export function legendMetrics(
  model: Pick<MsaViewModel, 'text' | 'textSize' | 'measureText'>,
) {
  const itemFont = model.textSize('small', LEGEND_FONT)
  const titleFont = model.textSize('base', LEGEND_FONT)
  const rowHeight = Math.ceil((titleFont * LEGEND_ROW_H) / LEGEND_FONT)
  const swatch = Math.min(LEGEND_SWATCH, rowHeight - 4)
  return {
    itemFont,
    titleFont,
    rowHeight,
    swatch,
    textX: LEGEND_PAD + swatch + 6,
    measure: model.text
      ? (text: string, fontSize: number) => model.measureText(text, fontSize)
      : (text: string) => text.length * LEGEND_CHAR_W,
  }
}

export type LegendMetrics = ReturnType<typeof legendMetrics>

/** the size a legend row's text draws at */
export function legendRowFont(entry: LegendEntry, metrics: LegendMetrics) {
  return entry.kind === 'title' ? metrics.titleFont : metrics.itemFont
}

function entryWidth(entry: LegendEntry, metrics: LegendMetrics) {
  const { measure, itemFont, textX } = metrics
  const text = measure(entry.label, legendRowFont(entry, metrics))
  const { gradient } = entry
  return gradient
    ? LEGEND_PAD * 2 +
        Math.max(
          LEGEND_GRADIENT_W,
          text,
          measure(`${gradient.minLabel}  ${gradient.maxLabel}`, itemFont),
        )
    : textX + LEGEND_PAD + text
}

// a note wraps to the column the other rows size, rather than widening it
function getLegendWidth(rows: LegendEntry[], metrics: LegendMetrics) {
  const widest = rows
    .filter(r => r.kind !== 'note')
    .reduce((a, r) => Math.max(a, entryWidth(r, metrics)), 0)
  return Math.min(LEGEND_MAX_W, Math.max(120, widest))
}

/** the lines a row's text takes in a column `width` wide */
export function legendLines(
  entry: LegendEntry,
  width: number,
  metrics: LegendMetrics,
) {
  const room = Math.max(8 * LEGEND_CHAR_W, width - LEGEND_PAD * 2)
  const size = legendRowFont(entry, metrics)
  const lines: string[] = []
  if (entry.kind === 'note') {
    for (const word of entry.label.split(' ')) {
      const last = lines.at(-1)
      const joined = `${last} ${word}`
      if (last !== undefined && metrics.measure(joined, size) <= room) {
        lines[lines.length - 1] = joined
      } else {
        lines.push(word)
      }
    }
  } else {
    lines.push(entry.label)
  }
  return lines
}

/**
 * a row's height: a line per line of text, and for a gradient its bar and
 * the end labels under it below the label line
 */
export function legendRowHeight(
  entry: LegendEntry,
  width: number,
  metrics: LegendMetrics,
) {
  const { rowHeight } = metrics
  return entry.gradient
    ? (entry.label ? rowHeight : 0) + 2 * rowHeight
    : legendLines(entry, width, metrics).length * rowHeight
}

export function legendHeight(
  rows: LegendEntry[],
  width: number,
  metrics: LegendMetrics,
) {
  return (
    LEGEND_PAD * 2 +
    rows.reduce((sum, row) => sum + legendRowHeight(row, width, metrics), 0)
  )
}

// resolved sizes/offsets (in svg user units) for the chosen export, shared by
// every layer; 'entire' renders the whole alignment unscrolled, 'viewport'
// mirrors the live scroll position, and 'selection' crops to the selected block
export interface Layout {
  width: number
  msaAreaWidth: number
  height: number
  contentHeight: number
  trackHeight: number
  // the band the minimap, the row panel headers and the tree overview stacked
  // on the scale bar share across the top
  topHeight: number
  offsetX: number
  offsetY: number
  includeMinimap: boolean
  legendWidth: number
  // the legend's rows, as many as fit beside the alignment and its tracks
  legendRows: LegendEntry[]
}

export function getLayout(model: MsaViewModel, opts: ExportSvgOptions): Layout {
  const {
    scrollX,
    scrollY,
    totalWidth,
    totalHeight,
    effectiveTreeAreaWidth,
    rowPanelsWidth,
    rowPanelsHeaderHeight,
    totalTrackAreaHeight,
    minimapHeight,
    msaAreaHeight,
    msaCanvasWidth,
    showHorizontalScrollbar,
    treeOverviewHeight,
    treeScaleBar,
  } = model
  const trackHeight = opts.includeTracks ? totalTrackAreaHeight : 0
  // the minimap reflects the live viewport scroll position, so it's only
  // meaningful for a viewport export, never for the entire alignment -- and
  // only when the live view shows one at all, since a minimap over an alignment
  // that already fits marks a viewport wider than the bar
  const includeMinimap =
    opts.exportType === 'viewport' &&
    !!opts.includeMinimap &&
    showHorizontalScrollbar
  const topHeight = Math.max(
    includeMinimap ? minimapHeight : 0,
    rowPanelsHeaderHeight,
    treeOverviewHeight + (treeScaleBar ? treeScaleBarHeight : 0),
  )
  const gutterWidth = effectiveTreeAreaWidth + rowPanelsWidth

  // width stays content-only; the legend occupies an extra column added at the
  // svg root in MsaSvg. The viewport export takes the alignment canvas's own
  // size rather than the widget's -- the widget box also covers the header, the
  // resize handle and the scrollbars, and rendering that box exports rows and
  // columns the scrollbars hide on screen
  const area =
    opts.exportType === 'viewport'
      ? {
          width: msaCanvasWidth,
          height: msaAreaHeight,
          offsetX: -scrollX,
          offsetY: -scrollY,
        }
      : ((opts.exportType === 'selection'
          ? selectionArea(model)
          : undefined) ?? {
          width: totalWidth,
          height: totalHeight,
          offsetX: 0,
          offsetY: 0,
        })
  const legendRows = exportLegendEntries(model, area.height + trackHeight)
  const legendWidth =
    legendRows.length > 0 ? getLegendWidth(legendRows, legendMetrics(model)) : 0
  return {
    width: area.width + gutterWidth,
    msaAreaWidth: area.width,
    height: area.height + trackHeight + topHeight,
    contentHeight: area.height,
    trackHeight,
    topHeight,
    offsetX: area.offsetX,
    offsetY: area.offsetY,
    includeMinimap,
    legendWidth,
    legendRows,
  }
}

/**
 * the selected block in alignment pixels: its visible columns, and the rows
 * from the first selected to the last as the view orders them
 */
export function selectionArea(model: MsaViewModel) {
  const { colWidth, rowHeight } = model
  const block = selectionBlock(model)
  return block
    ? {
        width: block.columns * colWidth,
        height: block.rows * rowHeight,
        offsetX: block.firstCol * colWidth,
        offsetY: block.firstRow * rowHeight,
      }
    : undefined
}

/**
 * the selected block an export draws, in visible columns and rows: from the
 * first selected row to the last, every row between them included
 */
export function selectionBlock(model: MsaViewModel) {
  const { resolvedSelection } = model
  const firstRow = resolvedSelection?.rowRuns[0]?.[0]
  const lastRow = resolvedSelection?.rowRuns.at(-1)?.[1]
  return resolvedSelection && firstRow !== undefined && lastRow !== undefined
    ? {
        firstCol: resolvedSelection.startCol,
        columns: resolvedSelection.endCol - resolvedSelection.startCol + 1,
        firstRow,
        rows: lastRow - firstRow + 1,
      }
    : undefined
}

/**
 * the exported page's size: the layout plus the legend column, and as tall as
 * the legend where the key outgrows a short alignment
 */
export function exportPageSize(model: MsaViewModel, layout: Layout) {
  const { width, height, legendWidth, legendRows, topHeight } = layout
  return {
    width: width + legendWidth,
    height:
      legendWidth > 0
        ? Math.max(
            height,
            topHeight +
              legendHeight(legendRows, legendWidth, legendMetrics(model)),
          )
        : height,
  }
}
