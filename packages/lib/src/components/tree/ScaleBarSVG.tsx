import React from 'react'

/** the size the scale bar's label draws at with no text style */
export const scaleBarFontSize = 10

/**
 * The branch-length scale bar: its label over a bracket `bar.px` wide, both
 * resting on `y`.
 */
export default function ScaleBarSVG({
  bar,
  marginLeft,
  y,
  color,
  fontSize,
}: {
  bar: { label: string; px: number }
  marginLeft: number
  y: number
  color: string
  fontSize: number
}) {
  return (
    <>
      <text x={marginLeft} y={y - 9} fontSize={fontSize} fill={color}>
        {bar.label}
      </text>
      <path
        d={`M${marginLeft} ${y - 7} v6 h${bar.px} v-6`}
        fill="none"
        stroke={color}
      />
    </>
  )
}
