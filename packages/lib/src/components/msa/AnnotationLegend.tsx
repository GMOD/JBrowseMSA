import React from 'react'

import ExpandLess from '@mui/icons-material/ExpandLess'
import ExpandMore from '@mui/icons-material/ExpandMore'
import { IconButton, Paper, Typography } from '@mui/material'
import { observer } from 'mobx-react'

import { legendZIndex } from '../../constants.ts'
import { fittedLegendEntries } from '../../legendSpec.ts'

import type { LegendEntry, LegendGradient } from '../../legendSpec.ts'
import type { MsaViewModel } from '../../model.ts'

const legendFontSize = 10
const legendMaxWidth = 220
const lineHeight = 1.4
const gradientBarHeight = 9
const listPadding = { top: 2, bottom: 4, sides: 6 }
// the share of the alignment area's height the key covers at most
const legendRoom = 0.6

/**
 * the px a row of the list takes: three lines for a ramp's label and bar, and
 * for a note the lines it wraps to at 0.6em a character, wider than the
 * average of a sans-serif face
 */
function entryHeight(entry: LegendEntry, itemFont: number, titleFont: number) {
  const line = itemFont * lineHeight
  const noteWidth = legendMaxWidth - listPadding.sides * 2
  return entry.kind === 'gradient'
    ? (entry.label ? line : 0) + gradientBarHeight + 2 + line
    : entry.kind === 'title'
      ? titleFont * lineHeight
      : entry.kind === 'note'
        ? line * Math.ceil((entry.label.length * itemFont * 0.6) / noteWidth)
        : line
}

function GradientRow({
  label,
  gradient,
  fontSize,
  fontFamily,
}: {
  label: string
  gradient: LegendGradient
  fontSize: number
  fontFamily?: string
}) {
  const { stops, minLabel, maxLabel } = gradient
  const textStyle = { fontSize, fontFamily, lineHeight }
  return (
    <div style={{ width: 120, padding: '1px 0' }}>
      {label ? (
        <Typography variant="caption" noWrap component="div" style={textStyle}>
          {label}
        </Typography>
      ) : null}
      <div
        style={{
          height: gradientBarHeight,
          background: `linear-gradient(to right, ${stops.map(s => `${s.color} ${s.offset * 100}%`).join(', ')})`,
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Typography variant="caption" style={textStyle}>
          {minLabel}
        </Typography>
        <Typography variant="caption" style={textStyle}>
          {maxLabel}
        </Typography>
      </div>
    </div>
  )
}

const AnnotationLegend = observer(function ({
  model,
}: {
  model: MsaViewModel
}) {
  const { legends, legendShown: expanded, fontFamily, msaAreaHeight } = model
  const itemFont = model.textSize('small', legendFontSize)
  const titleFont = model.textSize('base', legendFontSize)
  const maxHeight = Math.round(msaAreaHeight * legendRoom)
  const room = maxHeight - listPadding.top - listPadding.bottom
  const rows = fittedLegendEntries(
    { sections: legends },
    entries =>
      entries.reduce(
        (sum, entry) => sum + entryHeight(entry, itemFont, titleFont),
        0,
      ) <= room,
    1,
  )
  const ExpandIcon = expanded ? ExpandLess : ExpandMore

  return rows.length > 0 ? (
    <Paper
      data-testid="annotation-legend"
      elevation={3}
      style={{
        position: 'absolute',
        top: 4,
        right: 4,
        zIndex: legendZIndex,
        maxWidth: legendMaxWidth,
        maxHeight,
        display: 'flex',
        flexDirection: 'column',
        opacity: 0.95,
        pointerEvents: 'none',
      }}
    >
      <IconButton
        size="small"
        title={expanded ? 'Collapse key' : 'Expand key'}
        style={{
          padding: 1,
          pointerEvents: 'auto',
          ...(expanded && { position: 'absolute', top: 0, right: 0 }),
        }}
        onClick={() => {
          model.setLegendShown(!expanded)
        }}
      >
        <ExpandIcon style={{ fontSize: 14 }} />
      </IconButton>
      {expanded ? (
        <div
          style={{
            overflow: 'auto',
            padding: `${listPadding.top}px ${listPadding.sides}px ${listPadding.bottom}px`,
          }}
        >
          {rows.map((row, i) => (
            <div
              key={row.key}
              style={{ marginRight: i === 0 ? 18 : 0, pointerEvents: 'auto' }}
            >
              {row.gradient ? (
                <GradientRow
                  label={row.label}
                  gradient={row.gradient}
                  fontSize={itemFont}
                  fontFamily={fontFamily}
                />
              ) : (
                <div
                  role={row.toggle ? 'button' : undefined}
                  aria-pressed={row.toggle ? !row.hidden : undefined}
                  onClick={() => {
                    if (row.toggle) {
                      model.toggleLegendItem(row.toggle.hides, row.toggle.value)
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: row.toggle ? 'pointer' : undefined,
                    opacity: row.hidden ? 0.5 : undefined,
                  }}
                >
                  {row.color ? (
                    <div
                      style={{
                        width: 9,
                        height: 9,
                        flexShrink: 0,
                        background: row.color,
                      }}
                    />
                  ) : null}
                  <Typography
                    variant="caption"
                    noWrap={row.kind !== 'note'}
                    title={[
                      row.hint && row.hint !== row.label
                        ? `${row.label} (${row.hint})`
                        : row.label,
                      ...(row.toggle
                        ? [row.hidden ? 'click to show' : 'click to hide']
                        : []),
                    ].join(': ')}
                    style={{
                      fontSize: row.kind === 'title' ? titleFont : itemFont,
                      fontFamily,
                      lineHeight,
                      fontWeight: row.kind === 'title' ? 'bold' : undefined,
                      fontStyle: row.kind === 'note' ? 'italic' : undefined,
                      textDecoration: row.hidden ? 'line-through' : undefined,
                    }}
                  >
                    {row.label}
                  </Typography>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </Paper>
  ) : null
})

export default AnnotationLegend
