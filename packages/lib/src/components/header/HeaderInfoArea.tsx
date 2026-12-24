import React from 'react'

import { makeStyles } from '@jbrowse/core/util/tss-react'
import { Typography } from '@mui/material'
import { observer } from 'mobx-react'

import { formatPosition } from '../../rowCoordinates.ts'

import type { MsaViewModel } from '../../model.ts'

const useStyles = makeStyles()({
  container: {
    display: 'flex',
    overflow: 'hidden',
    margin: 'auto',
    marginLeft: 10,
  },
  nameFirst: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  nameRest: {
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
})

const HeaderInfoArea = observer(function ({ model }: { model: MsaViewModel }) {
  const { mouseOverRowName, hoveredCell } = model
  const { classes } = useStyles()
  if (!mouseOverRowName || !hoveredCell) {
    return null
  }
  const mid = Math.floor(mouseOverRowName.length / 2)
  const { residue, letter } = hoveredCell
  const coordinates = model.rowCoordinatesByRow.get(mouseOverRowName)
  const at = residue === undefined ? '' : formatPosition(coordinates, residue)
  const where = coordinates?.name ? ` ${coordinates.name}:${at}` : `:${at}`
  return (
    <Typography
      component="div"
      className={classes.container}
      title={mouseOverRowName}
    >
      <span className={classes.nameFirst}>
        {mouseOverRowName.slice(0, mid)}
      </span>
      <span className={classes.nameRest}>
        {mouseOverRowName.slice(mid)}
        {where} ({letter})
      </span>
    </Typography>
  )
})

export default HeaderInfoArea
