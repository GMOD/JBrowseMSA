import React, { useCallback } from 'react'

import { observer } from 'mobx-react'

import DragHandle from './DragHandle.tsx'

import type { MsaViewModel } from '../model.ts'
import type { BasicTrack } from '../types.ts'

const minViewHeight = 50

export const VerticalResizeHandle = observer(function ({
  model,
}: {
  model: MsaViewModel
}) {
  const onDrag = useCallback(
    (delta: number, startWidth: number) => {
      model.setTreeAreaWidth(
        Math.min(
          Math.max(0, startWidth + delta),
          model.width - model.resizeHandleWidth,
        ),
      )
    },
    [model],
  )
  return (
    <DragHandle
      axis="x"
      variant="resizer"
      getStart={() => model.effectiveTreeAreaWidth}
      onDrag={onDrag}
      style={{ width: model.resizeHandleWidth }}
    />
  )
})

export const HorizontalResizeHandle = observer(function ({
  model,
}: {
  model: MsaViewModel
}) {
  const onDrag = useCallback(
    (delta: number, startHeight: number) => {
      model.setHeight(Math.max(minViewHeight, startHeight + delta))
    },
    [model],
  )
  return (
    <DragHandle
      axis="y"
      variant="resizer"
      getStart={() => model.height}
      onDrag={onDrag}
      style={{ width: '100%', height: model.resizeHandleWidth }}
    />
  )
})

export const TrackResizeHandle = observer(function ({
  model,
  track,
}: {
  model: MsaViewModel
  track: BasicTrack
}) {
  const { id, resizable, height } = track.model
  const onDrag = useCallback(
    (delta: number, startHeight: number) => {
      model.setTrackHeight(id, Math.max(10, startHeight + delta))
    },
    [model, id],
  )
  return resizable ? (
    <DragHandle
      axis="y"
      variant="hoverResizer"
      getStart={() => height}
      onDrag={onDrag}
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        width: '100%',
        height: model.resizeHandleWidth,
        zIndex: 1,
      }}
    />
  ) : null
})
