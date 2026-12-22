import { useRef } from 'react'

import { maxClickTravel } from './selectionDrag.ts'

import type { ClientPoint } from './selectionDrag.ts'

/**
 * Tells a click from the release of a drag, since the browser fires `click`
 * after both: call `onPress` on mousedown, and act on a click only where
 * `isClick` holds.
 */
export function usePress() {
  const pressedAt = useRef<ClientPoint>(undefined)

  function onPress({ clientX, clientY }: ClientPoint) {
    pressedAt.current = { clientX, clientY }
  }

  function isClick({ clientX, clientY }: ClientPoint) {
    const from = pressedAt.current
    pressedAt.current = undefined
    return (
      !from ||
      Math.hypot(clientX - from.clientX, clientY - from.clientY) <=
        maxClickTravel
    )
  }

  return { onPress, isClick }
}
