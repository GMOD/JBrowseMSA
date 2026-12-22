/* eslint-disable react-refresh/only-export-components */
import React from 'react'

import { runInAction, when } from 'mobx'

import { axisFontSize } from './components/axis.ts'
import { visibleRowRange } from './components/getVisibleLeaves.ts'
import MinimapSVG from './components/minimap/MinimapSVG.tsx'
import { rasterApplies, rasterImageHref } from './components/msa/msaRaster.ts'
import {
  highlightStripShown,
  renderPersistentHighlights,
} from './components/msa/renderHighlights.ts'
import { renderMSABlock } from './components/msa/renderMSABlock.ts'
import { visibleColRange } from './components/msa/visibleColRange.ts'
import {
  drawHeaderAxis,
  headerAxisHeight,
  headerFontSize,
  headerRunsAcross,
} from './components/rowpanels/headerLayout.ts'
import { renderRowPanel } from './components/rowpanels/renderRowPanel.ts'
import { renderAllTracks } from './components/tracks/drawTracks.ts'
import ScaleBarSVG, {
  scaleBarFontSize,
} from './components/tree/ScaleBarSVG.tsx'
import { cladeLabelBoxes } from './components/tree/cladeBrackets.ts'
import { ellipsize } from './components/tree/ellipsize.ts'
import { renderTreeCanvas } from './components/tree/renderTreeCanvas.ts'
import { renderTreeOverview } from './components/tree/renderTreeOverview.ts'
import { trackLabelSize, treeScaleBarHeight } from './constants.ts'
import {
  LEGEND_GRADIENT_H,
  LEGEND_PAD,
  exportPageSize,
  getLayout,
  legendHeight,
  legendLines,
  legendMetrics,
  legendRowFont,
  legendRowHeight,
} from './exportLayout.ts'
import { renderToStaticMarkup, svgSafeColors } from './renderToStaticMarkup.ts'
import { outlineColor } from './util.ts'

import type { ExportSvgOptions, Layout } from './exportLayout.ts'
import type { LegendEntry } from './legendSpec.ts'
import type { MsaViewModel } from './model.ts'
import type { Context as ContextType } from '@jbrowse/svgcanvas'
import type { Theme } from '@mui/material'

export type { ExportSvgOptions } from './exportLayout.ts'

export async function renderToSvg(model: MsaViewModel, opts: ExportSvgOptions) {
  // dataInitialized stays false while the model holds a load error, so waiting
  // on it alone would never settle
  await when(() => model.dataInitialized || !!model.error)
  const { error } = model
  if (error) {
    throw error instanceof Error
      ? error
      : new Error('the view holds a load error', { cause: error })
  }
  const { Context } = await import('@jbrowse/svgcanvas')
  // Each svgcanvas layer is already serialized SVG, and React would have to
  // parse it into a second DOM only for the export to serialize it back out.
  // The layers register themselves here instead, and their markup is spliced
  // into the page as strings.
  const layers = new Map<string, ContextType>()
  const live = model.text
  // one action, so the view's own text style is back before any reaction or
  // render sees the export's
  const markup = runInAction(() => {
    model.setText(opts.text ?? live)
    try {
      return renderToStaticMarkup(
        <MsaSvg
          model={model}
          theme={opts.theme}
          Context={Context}
          layout={getLayout(model, opts)}
          layers={layers}
        />,
      )
    } finally {
      model.setText(live)
    }
  })
  // innerHTML serializes as HTML, and an XML parser rejects its &nbsp;
  return svgSafeColors(
    markup.replaceAll(/<g data-layer="([^"]+)"><\/g>/g, (match, id: string) => {
      const ctx = layers.get(id)
      return ctx ? `<g id="${id}">${ctx.getSvg().innerHTML}</g>` : match
    }),
  ).replaceAll('&nbsp;', '&#160;')
}

function MsaSvg({
  model,
  theme,
  Context,
  layout,
  layers,
}: {
  model: MsaViewModel
  theme: Theme
  Context: typeof ContextType
  layout: Layout
  layers: LayerMap
}) {
  const { width, trackHeight, includeMinimap, legendWidth, topHeight } = layout
  const { effectiveTreeAreaWidth, rowPanelsWidth } = model
  const { width: totalWidth, height } = exportPageSize(model, layout)
  const legendTop = topHeight
  const props = { Context, model, theme, layout, layers }

  const body = (
    <>
      {trackHeight > 0 ? <TrackRendering {...props} /> : null}
      <g
        transform={trackHeight > 0 ? `translate(0 ${trackHeight})` : undefined}
      >
        <CoreRendering {...props} />
      </g>
    </>
  )

  return (
    <svg
      width={totalWidth}
      height={height}
      xmlns="http://www.w3.org/2000/svg"
      xmlnsXlink="http://www.w3.org/1999/xlink"
      viewBox={`0 0 ${totalWidth} ${height}`}
      // the canvas layers name the family on each glyph; the legend, labels
      // and headers inherit it here instead of an editor's default serif
      fontFamily={model.fontFace.family}
    >
      {/* every layer below draws in the theme's colors, so the page has to be
          the theme's background too -- a hardcoded white one turns a dark-theme
          export into white text on white */}
      <rect
        width="100%"
        height="100%"
        fill={theme.palette.background.default}
      />
      {topHeight > 0 ? (
        <>
          {includeMinimap ? (
            <g
              id="minimap-panel"
              transform={`translate(${effectiveTreeAreaWidth + rowPanelsWidth} 0)`}
            >
              <MinimapSVG model={model} theme={theme} />
            </g>
          ) : null}
          <RowPanelHeadersSVG
            model={model}
            theme={theme}
            bandHeight={topHeight}
            Context={Context}
            layers={layers}
          />
          {model.overviewShown ? (
            <TreeOverviewSVG
              model={model}
              theme={theme}
              Context={Context}
              layers={layers}
            />
          ) : null}
          <TreeScaleBarSVG model={model} theme={theme} />
          <g transform={`translate(0 ${topHeight})`}>{body}</g>
        </>
      ) : (
        body
      )}
      {legendWidth > 0 ? (
        <g id="legend-panel" transform={`translate(${width} ${legendTop})`}>
          <LegendSVG
            model={model}
            theme={theme}
            rows={layout.legendRows}
            width={legendWidth}
          />
        </g>
      ) : null}
    </svg>
  )
}

// The tree overview in the top band, over the tree column, where the live view
// puts it. It is part of the figure rather than chrome: the inset is what says
// where the focused clade sits in the whole tree.
function TreeOverviewSVG({
  model,
  theme,
  Context,
  layers,
}: {
  model: MsaViewModel
  theme: Theme
  Context: typeof ContextType
  layers: LayerMap
}) {
  const { effectiveTreeAreaWidth, overviewHeight, id } = model
  const ctx = new Context(effectiveTreeAreaWidth, overviewHeight)
  renderTreeOverview({
    model,
    ctx,
    theme,
    width: effectiveTreeAreaWidth,
    height: overviewHeight,
  })
  return (
    <ClipGroup
      panelId="tree-overview"
      clipId={`tree-overview-${id}`}
      width={effectiveTreeAreaWidth}
      height={overviewHeight}
      ctx={ctx}
      layers={layers}
    />
  )
}

// The branch-length scale bar under the tree overview, where the live view
// puts it (see TreeRuler). A phylogram whose branch lengths are drawn to a
// scale nothing states is a figure a reader cannot measure, so the export
// carries the bar even though it is chrome on screen.
function TreeScaleBarSVG({
  model,
  theme,
}: {
  model: MsaViewModel
  theme: Theme
}) {
  const { marginLeft, treeScaleBar: bar, treeOverviewHeight } = model
  if (!bar) {
    return null
  }
  return (
    <g id="tree-scalebar">
      <ScaleBarSVG
        bar={bar}
        marginLeft={marginLeft}
        y={treeOverviewHeight + treeScaleBarHeight}
        color={theme.palette.text.primary}
        fontSize={model.textSize('small', scaleBarFontSize)}
      />
    </g>
  )
}

function drawn(ctx: ContextType, draw: (ctx: ContextType) => void) {
  draw(ctx)
  return ctx
}

// Each strip's header over the column it names, turned on its side, where the
// live view puts it (see RowPanelHeaders). The baseline runs up the figure, so
// the name sits to the left of it, the way TrackLabelsSVG offsets a horizontal
// baseline by a third of the font size. A panel with a value scale draws its
// axis at the foot of the band and its header across above it.
function RowPanelHeadersSVG({
  model,
  theme,
  bandHeight,
  Context,
  layers,
}: {
  model: MsaViewModel
  theme: Theme
  bandHeight: number
  Context: typeof ContextType
  layers: LayerMap
}) {
  const { resolvedRowPanels, effectiveTreeAreaWidth, fontSize, id } = model
  const { family } = model.fontFace
  const color = theme.palette.text.primary
  const headerFont = model.textSize('base', headerFontSize(fontSize))
  const axisFont = { size: model.textSize('small', axisFontSize), family }
  return resolvedRowPanels.length === 0 ? null : (
    <g id="rowpanel-headers">
      {resolvedRowPanels.map((panel, i) => {
        const { axis } = panel
        const left = effectiveTreeAreaWidth + panel.offsetX
        const y = bandHeight - 4 - (axis ? headerAxisHeight : 0)
        const across = headerRunsAcross(panel, headerFont, family)
        const size = across ? headerFont : Math.min(headerFont, panel.width)
        const center = left + panel.width / 2
        const x = across ? center : center + size / 3
        const room = across ? panel.width : y - LEGEND_PAD
        const ctx = axis
          ? drawn(new Context(panel.width, headerAxisHeight), c => {
              drawHeaderAxis(c, axis, color, axisFont)
            })
          : undefined
        return (
          <React.Fragment key={panel.id}>
            {size < 5 ? null : (
              <text
                x={x}
                y={y}
                {...(across
                  ? { textAnchor: 'middle' }
                  : { transform: `rotate(-90 ${x} ${y})` })}
                fontSize={size}
                fill={color}
              >
                {
                  ellipsize(t => model.measureText(t, size), panel.header, room)
                    .text
                }
              </text>
            )}
            {ctx ? (
              <ClipGroup
                panelId={`rowpanel-axis-${i}`}
                clipId={`rowpanel-axis-${id}-${i}`}
                width={panel.width}
                height={headerAxisHeight}
                transform={`translate(${left} ${bandHeight - headerAxisHeight})`}
                ctx={ctx}
                layers={layers}
              />
            ) : null}
          </React.Fragment>
        )
      })}
    </g>
  )
}

// Each bracket's label in the gutter beside its bar, where the live view
// puts it (see CladeLabels). The canvas layer draws the bar; a label longer
// than the gutter or the clade is clipped, since text that overruns runs off
// the figure. cladeGutterWidth sizes the gutter with the same measureText,
// so a label the gutter holds keeps every character.
function CladeLabelsSVG({
  model,
  theme,
  offsetY,
}: {
  model: MsaViewModel
  theme: Theme
  offsetY: number
}) {
  const boxes = cladeLabelBoxes(model)
  return boxes.length === 0 ? null : (
    <g id="clade-labels">
      {boxes.map(box => {
        const { fontSize } = box
        const top = box.top - offsetY
        const x = box.horizontal ? box.left : box.left + fontSize
        const y = box.horizontal
          ? top + box.height / 2 + fontSize / 3
          : top + box.height / 2
        return (
          <text
            key={box.key}
            x={x}
            y={y}
            textAnchor={box.horizontal ? undefined : 'middle'}
            transform={box.horizontal ? undefined : `rotate(-90 ${x} ${y})`}
            fontSize={fontSize}
            fill={box.color ?? theme.palette.text.primary}
          >
            {
              ellipsize(
                t => model.measureText(t, fontSize),
                box.label,
                box.horizontal ? box.width : box.height,
              ).text
            }
          </text>
        )
      })}
    </g>
  )
}

// the color keys drawn as a reserved column to the right of the alignment,
// mirroring the on-screen AnnotationLegend overlay
function LegendSVG({
  model,
  theme,
  rows,
  width,
}: {
  model: MsaViewModel
  theme: Theme
  rows: LegendEntry[]
  width: number
}) {
  const metrics = legendMetrics(model)
  const { itemFont, rowHeight, swatch, textX, measure } = metrics
  const boxHeight = legendHeight(rows, width, metrics)
  const ink = theme.palette.text.primary
  // the column is capped at LEGEND_MAX_W, so a name too long for it is
  // clipped here, where it would otherwise run off the figure
  const clip = (text: string, x: number, size: number) =>
    ellipsize(t => measure(t, size), text, width - x - LEGEND_PAD).text
  const barWidth = width - 4 - LEGEND_PAD * 2
  const tops = rows.reduce<number[]>(
    (acc, row, i) => [...acc, acc[i]! + legendRowHeight(row, width, metrics)],
    [LEGEND_PAD],
  )
  return (
    <g>
      <rect
        x={0}
        y={0}
        width={width - 4}
        height={boxHeight}
        fill={theme.palette.background.paper}
        stroke={theme.palette.divider}
        rx={2}
      />
      {rows.map((row, i) => {
        const y = tops[i]!
        const baseline = y + swatch - 1
        const barTop = y + (row.label ? rowHeight : 0) + 2
        const labelY = barTop + LEGEND_GRADIENT_H + itemFont
        const font = legendRowFont(row, metrics)
        const gradientId = `${model.id}-legend-gradient-${i}`
        return row.gradient ? (
          <g key={row.key}>
            {row.label ? (
              <text x={LEGEND_PAD} y={baseline} fontSize={font} fill={ink}>
                {clip(row.label, LEGEND_PAD, font)}
              </text>
            ) : null}
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                {row.gradient.stops.map(stop => (
                  <stop
                    key={stop.offset}
                    offset={stop.offset}
                    stopColor={stop.color}
                  />
                ))}
              </linearGradient>
            </defs>
            <rect
              x={LEGEND_PAD}
              y={barTop}
              width={barWidth}
              height={LEGEND_GRADIENT_H}
              fill={`url(#${gradientId})`}
            />
            <text x={LEGEND_PAD} y={labelY} fontSize={itemFont} fill={ink}>
              {row.gradient.minLabel}
            </text>
            <text
              x={LEGEND_PAD + barWidth}
              y={labelY}
              fontSize={itemFont}
              fill={ink}
              textAnchor="end"
            >
              {row.gradient.maxLabel}
            </text>
          </g>
        ) : (
          <g key={row.key}>
            {row.kind === 'swatch' && row.color ? (
              <rect
                x={LEGEND_PAD}
                y={y}
                width={swatch}
                height={swatch}
                fill={row.color}
                stroke={outlineColor(row.color)}
              />
            ) : null}
            {legendLines(row, width, metrics).map((line, n) => (
              <text
                key={n}
                x={row.kind === 'swatch' ? textX : LEGEND_PAD}
                y={baseline + n * rowHeight}
                fontSize={font}
                fontWeight={row.kind === 'title' ? 'bold' : undefined}
                fontStyle={row.kind === 'note' ? 'italic' : undefined}
                fill={row.kind === 'note' ? theme.palette.text.secondary : ink}
              >
                {clip(line, row.kind === 'swatch' ? textX : LEGEND_PAD, font)}
              </text>
            ))}
          </g>
        )
      })}
    </g>
  )
}

type LayerMap = Map<string, ContextType>

interface LayerProps {
  model: MsaViewModel
  theme: Theme
  layout: Layout
  Context: typeof ContextType
  layers: LayerMap
}

function CoreRendering({ model, theme, layout, Context, layers }: LayerProps) {
  const { contentHeight, offsetX, offsetY, msaAreaWidth } = layout
  const { effectiveTreeAreaWidth, rowPanelsWidth, resolvedRowPanels, id } =
    model

  const treeCtx = new Context(effectiveTreeAreaWidth, contentHeight)
  renderTreeCanvas({
    model,
    theme,
    ctx: treeCtx,
    offsetY,
    blockSizeYOverride: contentHeight,
    highResScaleFactorOverride: 1,
  })

  const rowPanelCtxs = resolvedRowPanels.map(panel => {
    const ctx = new Context(panel.width, contentHeight)
    renderRowPanel({
      model,
      theme,
      panel,
      ctx,
      offsetY,
      blockSizeYOverride: contentHeight,
      highResScaleFactorOverride: 1,
    })
    return { panel, ctx }
  })

  const raster = rasterBackground({ model, theme, layout })

  const msaCtx = new Context(msaAreaWidth, contentHeight)
  renderMSABlock({
    model,
    theme,
    ctx: msaCtx,
    offsetX,
    offsetY,
    blockSizeXOverride: msaAreaWidth,
    blockSizeYOverride: contentHeight,
    highResScaleFactorOverride: 1,
    rasterTiles: !!raster,
    domains: true,
  })
  msaCtx.resetTransform()
  renderPersistentHighlights({
    ctx: msaCtx,
    model,
    theme,
    offsetX,
    offsetY,
    width: msaAreaWidth,
    height: contentHeight,
    stripShown: layout.trackHeight > 0 && highlightStripShown(model),
  })

  return (
    <>
      <ClipGroup
        panelId="tree-panel"
        clipId={`tree-${id}`}
        width={effectiveTreeAreaWidth}
        height={contentHeight}
        ctx={treeCtx}
        layers={layers}
        overlay={
          <CladeLabelsSVG model={model} theme={theme} offsetY={offsetY} />
        }
      />
      {rowPanelCtxs.map(({ panel, ctx }, i) => (
        <ClipGroup
          key={panel.id}
          panelId={`rowpanel-${i}`}
          clipId={`rowpanel-${id}-${i}`}
          width={panel.width}
          height={contentHeight}
          transform={`translate(${effectiveTreeAreaWidth + panel.offsetX} 0)`}
          ctx={ctx}
          layers={layers}
        />
      ))}
      <ClipGroup
        panelId="msa-panel"
        clipId={`msa-${id}`}
        width={msaAreaWidth}
        height={contentHeight}
        transform={`translate(${effectiveTreeAreaWidth + rowPanelsWidth} 0)`}
        ctx={msaCtx}
        layers={layers}
        underlay={raster}
      />
    </>
  )
}

/**
 * The alignment background as a single <image>, wherever the live canvas
 * draws the raster.
 *
 * The vector path's <rect> per cell exhausts the heap on a real alignment. The
 * image is one pixel per cell, and image-rendering keeps the upscaled cell
 * edges hard, so it matches the rects pixel for pixel.
 */
function rasterBackground({
  model,
  theme,
  layout,
}: {
  model: MsaViewModel
  theme: Theme
  layout: Layout
}) {
  const { contentHeight, offsetX, offsetY, msaAreaWidth } = layout
  const { colWidth, rowHeight } = model
  if (!rasterApplies(model)) {
    return undefined
  }
  const { xStart, xEnd } = visibleColRange({
    offsetX,
    blockWidth: msaAreaWidth,
    colWidth,
  })
  const { yStart, yEnd } = visibleRowRange({
    model,
    offsetY,
    blockSizeY: contentHeight,
  })
  const numCols = Math.min(xEnd, model.numColumns) - xStart
  const numRows = Math.min(yEnd, model.numRows) - yStart
  const href = rasterImageHref({
    model,
    theme,
    col0: xStart,
    row0: yStart,
    numCols,
    numRows,
  })
  return href ? (
    <image
      href={href}
      x={xStart * colWidth - offsetX}
      y={yStart * rowHeight - offsetY}
      width={numCols * colWidth}
      height={numRows * rowHeight}
      imageRendering="pixelated"
      preserveAspectRatio="none"
    />
  ) : undefined
}

function TrackRendering({ model, theme, layout, Context, layers }: LayerProps) {
  const { trackHeight, offsetX, msaAreaWidth } = layout
  const { effectiveTreeAreaWidth, rowPanelsWidth, id } = model

  const ctx = new Context(msaAreaWidth, trackHeight)
  renderAllTracks({
    model,
    ctx,
    theme,
    offsetX,
    blockSizeXOverride: msaAreaWidth,
    highResScaleFactorOverride: 1,
  })

  return (
    <>
      <TrackLabelsSVG model={model} theme={theme} />
      <g transform={`translate(${effectiveTreeAreaWidth + rowPanelsWidth} 0)`}>
        <ClipGroup
          panelId="tracks-panel"
          clipId={`tracks-${id}`}
          width={msaAreaWidth}
          height={trackHeight}
          ctx={ctx}
          layers={layers}
        />
      </g>
    </>
  )
}

// Each track's name in the tree-width column beside it, where the live view
// puts it (see TrackLabel). Without these the figure has an unlabeled bar chart
// and an unlabeled logo, and nothing says which is which.
function TrackLabelsSVG({
  model,
  theme,
}: {
  model: MsaViewModel
  theme: Theme
}) {
  const {
    shownTracks,
    effectiveTreeAreaWidth,
    fontSize,
    labelsShown,
    trackLabelsShown,
  } = model
  if (!labelsShown || !trackLabelsShown) {
    return null
  }
  const labels = shownTracks.map((track, i) => {
    const { id, name, height } = track.model
    const size = trackLabelSize(height, fontSize)
    const top = shownTracks
      .slice(0, i)
      .reduce((acc, t) => acc + t.model.height, 0)
    // centred on the track, as the live view's flex row centres it
    return { id, name, size, baseline: top + height / 2 + size * 0.35 }
  })
  return (
    <>
      {labels.map(({ id, name, size, baseline }) => {
        return size < 5 ? null : (
          <text
            key={id}
            x={effectiveTreeAreaWidth - 4}
            y={baseline}
            fontSize={size}
            textAnchor="end"
            fill={theme.palette.text.primary}
          >
            {
              ellipsize(
                t => model.measureText(t, size),
                name,
                effectiveTreeAreaWidth - 4,
              ).text
            }
          </text>
        )
      })}
    </>
  )
}

// Clips a svgcanvas Context to its box and leaves a placeholder for renderToSvg
// to splice the layer's own markup into. `underlay` draws beneath that markup,
// and `overlay` above it, inside the same clip, for the parts of a layer React
// emits directly.
//
// `panelId` names the spliced group in the output, the same name in every
// export, so a figure can be taken apart in Illustrator or svgutils. `clipId`
// carries the model id, which keeps two viewers on one page from colliding.
function ClipGroup({
  panelId,
  clipId,
  width,
  height,
  transform,
  ctx,
  layers,
  underlay,
  overlay,
}: {
  panelId: string
  clipId: string
  width: number
  height: number
  transform?: string
  ctx: ContextType
  layers: LayerMap
  underlay?: React.ReactNode
  overlay?: React.ReactNode
}) {
  layers.set(panelId, ctx)
  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={width} height={height} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`} transform={transform}>
        {underlay}
        <g data-layer={panelId} />
        {overlay}
      </g>
    </>
  )
}
