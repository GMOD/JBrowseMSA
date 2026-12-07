import React, { lazy, useRef, useState } from 'react'

import BaseTooltip from '@jbrowse/core/ui/BaseTooltip'
import { makeStyles } from '@jbrowse/core/util/tss-react'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import CloseIcon from '@mui/icons-material/Close'
import { IconButton, Menu, MenuItem } from '@mui/material'
import { observer } from 'mobx-react'

import { labelLineHeight, trackLabelSize } from '../constants.ts'
import { useWheelScroll } from '../useWheelScroll.ts'
import { onMsaKey } from './msa/msaKeys.ts'
import TrackBlocks from './tracks/TrackBlocks.tsx'
import TrackTooltipContent from './tracks/TrackTooltipContent.tsx'
import { useTrackHover } from './tracks/useTrackHover.ts'

import type { MsaViewModel } from '../model.ts'
import type { BasicTrack } from '../types.ts'

const TrackInfoDialog = lazy(() => import('./dialogs/TrackInfoDialog.tsx'))

const useStyles = makeStyles()(theme => ({
  button: {
    padding: 0,
  },
  // where the pointer can hover, the hide and menu buttons stay out of sight
  // until the label is pointed at or tabbed into or their menu is open, and
  // then sit over the end of the name, above the hairline under it, so a stack
  // of tracks reads as a column of names and each name has the whole width
  label: {
    position: 'relative',
    '@media (hover: hover)': {
      '& [data-track-controls]': {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 1,
        opacity: 0,
        background: theme.palette.background.paper,
      },
      '&:hover [data-track-controls], &:focus-within [data-track-controls], & [data-track-controls][data-menu-open]':
        {
          opacity: 1,
        },
    },
  },
  // a hairline under every track but the last, across the labels as well as
  // the alignment. A resizable track's handle draws the same line again over
  // its canvas, which paints over this one, and tracks sharing a height have
  // no handle between them. Inset, so the line costs no layout height:
  // totalTrackAreaHeight sums the model's heights, and the column indicator is
  // drawn against that sum
  row: {
    display: 'flex',
    '&:not(:last-child)': {
      boxShadow: `inset 0 -1px 0 ${theme.palette.divider}`,
    },
  },
}))

const TrackLabel = observer(function TrackLabel({
  model,
  track,
}: {
  model: MsaViewModel
  track: BasicTrack
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement>()
  const closeMenu = () => {
    setAnchorEl(undefined)
  }
  const { labelsShown, fontSize, effectiveTreeAreaWidth: width } = model
  const {
    model: { name, height },
  } = track
  const { classes } = useStyles()
  const labelSize = trackLabelSize(height, fontSize)
  const closeSize = Math.min(height, Math.max(fontSize, 16))

  return model.trackLabelsShown ? (
    // a flex row, not inline text: zooming in grows fontSize against a tree
    // area the leaf labels sized, and a name that wrapped took its menu button
    // onto a second line, under the next track's button
    <div
      className={classes.label}
      style={{
        width,
        height,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 2,
        fontSize: labelSize,
        lineHeight: labelLineHeight,
        fontFamily: model.fontFace.family,
      }}
    >
      <span
        title={name}
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {labelsShown ? name : ''}
      </span>
      <span
        data-track-controls
        data-menu-open={anchorEl ? '' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          flexShrink: 0,
        }}
      >
        <IconButton
          className={classes.button}
          aria-label={`Hide ${name} track`}
          title="Hide track"
          style={{ width: closeSize, height: closeSize }}
          onClick={() => {
            model.toggleTrack(track.model.id)
          }}
        >
          <CloseIcon style={{ fontSize: closeSize * 0.8 }} />
        </IconButton>
        <IconButton
          className={classes.button}
          aria-label={`${name} track menu`}
          style={{ width: closeSize, height: closeSize }}
          onClick={event => {
            setAnchorEl(event.currentTarget)
          }}
        >
          <ArrowDropDownIcon style={{ fontSize: closeSize }} />
        </IconButton>
      </span>
      {anchorEl ? (
        <Menu
          anchorEl={anchorEl}
          transitionDuration={0}
          open
          onClose={() => {
            closeMenu()
          }}
        >
          <MenuItem
            dense
            onClick={() => {
              model.toggleTrack(track.model.id)
              closeMenu()
            }}
          >
            Hide track
          </MenuItem>
          <MenuItem
            dense
            onClick={() => {
              model.queueDialog(onClose => [
                TrackInfoDialog,
                { onClose, model: track.model },
              ])
              closeMenu()
            }}
          >
            Get info
          </MenuItem>
        </Menu>
      ) : null}
    </div>
  ) : (
    <div style={{ width, height, flexShrink: 0 }} />
  )
})

const Track = observer(function ({
  model,
  track,
}: {
  model: MsaViewModel
  track: BasicTrack
}) {
  const { resizeHandleWidth, rowPanelsWidth, showColumnStats } = model
  const {
    model: { height },
  } = track
  const ref = useRef<HTMLDivElement>(null)
  useWheelScroll({ ref, model, axes: 'x' })
  const { classes } = useStyles()
  const bands =
    track.model.kind === 'highlights' ? (track.model.bands ?? []) : undefined
  const {
    anchor,
    pointer,
    onMouseMove,
    onMouseDown,
    onClick,
    onDoubleClick,
    onMouseLeave,
  } = useTrackHover({
    model,
    tooltip: showColumnStats || !!bands,
    marks: track.model.kind === 'features' || track.model.kind === 'link',
    bands,
  })

  return (
    <div className={classes.row} style={{ height }}>
      <TrackLabel model={model} track={track} />
      {/* the row panels are row space, so a track leaves their column empty
      and starts where the alignment canvas does */}
      <div
        style={{ width: rowPanelsWidth + resizeHandleWidth, flexShrink: 0 }}
      />
      <div
        ref={ref}
        data-testid={`track_${track.model.id}`}
        tabIndex={-1}
        onKeyDown={event => {
          if (onMsaKey(model, event)) {
            event.preventDefault()
          }
        }}
        onMouseMove={event => {
          if (ref.current) {
            onMouseMove(event, ref.current)
          }
        }}
        onMouseDown={event => {
          if (ref.current) {
            onMouseDown(event, ref.current)
          }
        }}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onMouseLeave={() => {
          onMouseLeave()
        }}
        style={{ outline: 'none', cursor: bands ? 'pointer' : undefined }}
      >
        <TrackBlocks model={model} track={track} pointer={pointer} />
        {anchor ? (
          <BaseTooltip clientPoint={anchor.clientPoint}>
            <TrackTooltipContent
              model={model}
              track={track}
              pointer={anchor.value}
            />
          </BaseTooltip>
        ) : null}
      </div>
    </div>
  )
})

export default Track
