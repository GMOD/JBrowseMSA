import type { MsaViewModel } from '../../model.ts'

export function onMsaKey(
  model: MsaViewModel,
  {
    key,
    shiftKey,
    ctrlKey,
    altKey,
    metaKey,
  }: {
    key: string
    shiftKey: boolean
    ctrlKey?: boolean
    altKey?: boolean
    metaKey?: boolean
  },
) {
  // the browser's own: Ctrl+0 and Ctrl+minus zoom the page, Alt+Left goes back
  if (ctrlKey || altKey || metaKey) {
    return false
  }
  const { colWidth, rowHeight, msaCanvasWidth, msaAreaHeight } = model
  const dx = shiftKey ? msaCanvasWidth : colWidth
  const dy = shiftKey ? msaAreaHeight : rowHeight
  switch (key) {
    case 'ArrowLeft':
      model.doScrollX(dx)
      return true
    case 'ArrowRight':
      model.doScrollX(-dx)
      return true
    case 'ArrowUp':
      model.doScrollY(dy)
      return true
    case 'ArrowDown':
      model.doScrollY(-dy)
      return true
    case '+':
    case '=':
      model.zoomIn()
      return true
    case '-':
      model.zoomOut()
      return true
    case '0':
      model.resetZoom()
      return true
    case 'Home':
      model.setScrollX(0)
      return true
    case 'End':
      model.setScrollX(model.maxScrollX)
      return true
    case 'Escape':
      if (model.selection) {
        model.clearSelection()
        return true
      }
      return false
    default:
      return false
  }
}
