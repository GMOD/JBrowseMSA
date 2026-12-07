import React, { useState } from 'react'

import { useTheme } from '@mui/material'

import { useDragScroll } from '../useDragScroll.ts'

import type { Theme } from '@mui/material'

export const scrollbarThumbFill = 'rgba(66,119,127,0.3)'

// the model's resizeHandleWidth feeds the layout, so a divider keeps its drawn
// width and widens its target with this much invisible margin each side
const hitSlop = 4

// The scroll thumbs (minimap, vertical scrollbar) and the resize dividers are
// one widget -- press, drag along an axis, report the pixel delta -- differing
// only in the affordance they present, so the variant carries the whole
// difference rather than a second copy of the drag wiring. A track's divider
// is a `hoverResizer`: a hairline along its bottom edge, over the track's
// canvas, filled only under the pointer or while dragged. The divider color is
// translucent, so it lies over the background color, and the line matches the
// one under the track's label wherever the canvas is.
function resizerHoveredFill(theme: Theme) {
  return theme.palette.mode === 'dark'
    ? theme.palette.grey[600]
    : 'rgba(150,150,150)'
}

const variants: Record<
  'thumb' | 'resizer' | 'hoverResizer',
  {
    fill: (theme: Theme) => string
    fillHovered: (theme: Theme) => string
    cursor: (axis: 'x' | 'y') => string
    position: React.CSSProperties['position']
    zIndex?: number
  }
> = {
  thumb: {
    fill: () => scrollbarThumbFill,
    fillHovered: () => 'rgba(66,119,127,0.6)',
    cursor: () => 'pointer',
    position: 'absolute',
    zIndex: 100,
  },
  resizer: {
    fill: theme =>
      theme.palette.mode === 'dark'
        ? theme.palette.grey[800]
        : 'rgba(200,200,200)',
    fillHovered: resizerHoveredFill,
    cursor: axis => (axis === 'x' ? 'ew-resize' : 'ns-resize'),
    position: 'relative',
  },
  hoverResizer: {
    fill: theme =>
      [theme.palette.divider, theme.palette.background.paper]
        .map(color => `linear-gradient(to top, ${color} 1px, transparent 1px)`)
        .join(', '),
    fillHovered: resizerHoveredFill,
    cursor: axis => (axis === 'x' ? 'ew-resize' : 'ns-resize'),
    position: 'relative',
  },
}

/**
 * A handle dragged along a single axis. `getStart` is read at mousedown and
 * handed back to `onDrag` alongside the pixel delta since, so a caller only
 * supplies the dimension it drives and where the handle sits.
 *
 * Memoize `onDrag` (useCallback) so the document listeners are not re-attached
 * on every render.
 */
export default function DragHandle({
  axis,
  variant,
  getStart,
  onDrag,
  style,
}: {
  axis: 'x' | 'y'
  variant: keyof typeof variants
  getStart: () => number
  onDrag: (delta: number, startValue: number) => void
  style: React.CSSProperties
}) {
  const theme = useTheme()
  const [hovered, setHovered] = useState(false)
  const { dragging, startDrag } = useDragScroll(axis, onDrag)
  const { fill, fillHovered, cursor, position, zIndex } = variants[variant]
  const resizer = variant !== 'thumb'

  return (
    <div
      {...(resizer && {
        role: 'separator',
        'aria-orientation': axis === 'x' ? 'vertical' : 'horizontal',
      })}
      onMouseEnter={() => {
        setHovered(true)
      }}
      onMouseLeave={() => {
        setHovered(false)
      }}
      onPointerDown={event => {
        startDrag(event, getStart())
      }}
      style={{
        position,
        touchAction: 'none',
        zIndex,
        cursor: cursor(axis),
        background: hovered || dragging ? fillHovered(theme) : fill(theme),
        ...style,
      }}
    >
      {resizer ? (
        <div
          style={{
            position: 'absolute',
            zIndex: 101,
            ...(axis === 'x'
              ? { top: 0, bottom: 0, left: -hitSlop, right: -hitSlop }
              : { left: 0, right: 0, top: -hitSlop, bottom: -hitSlop }),
          }}
        />
      ) : null}
    </div>
  )
}
