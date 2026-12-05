import React from 'react'

import { Checkbox, FormControlLabel, Tooltip } from '@mui/material'
import { observer } from 'mobx-react'

import type { MsaViewModel } from '../../model.ts'

// the label and the control jbrowse-components' ScrollZoomToggle uses, kept
// local because a host's older core lacks that export
export const scrollZoomLabel = 'Zoom on scroll'

const scrollZoomHelp =
  'The mouse wheel zooms the alignment instead of scrolling it; shift+scroll still scrolls. ctrl+scroll (⌘+scroll on a Mac) zooms either way.'

const ScrollZoomCheckbox = observer(function ({
  model,
}: {
  model: MsaViewModel
}) {
  return (
    <Tooltip title={scrollZoomHelp} describeChild>
      <FormControlLabel
        data-testid="scroll-zoom-toggle"
        style={{
          marginLeft: 4,
          marginRight: model.embeddedMode ? 0 : 8,
          whiteSpace: 'nowrap',
        }}
        control={
          <Checkbox
            size="small"
            checked={model.scrollZoom !== false}
            onChange={() => {
              model.setScrollZoom(model.scrollZoom === false ? 'both' : false)
            }}
            style={{ padding: 6 }}
          />
        }
        label={model.embeddedMode ? '' : scrollZoomLabel}
        slotProps={{ typography: { variant: 'body2' } }}
      />
    </Tooltip>
  )
})

export default ScrollZoomCheckbox
