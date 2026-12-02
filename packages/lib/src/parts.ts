import { defaultNodeLabelsShown, defaultNodesShown } from './constants.ts'
import { constantColor } from './scales.ts'

import type { Nodes, PartColor } from './types.ts'

/**
 * `nodes` with `show` and `labels.show` set and `encoding` kept, each left
 * out at its default, and unset where nothing is left
 */
export function nodesWith(
  nodes: Nodes | undefined,
  show: boolean,
  labelsShown: boolean,
) {
  const next = {
    ...(show === defaultNodesShown ? {} : { show }),
    ...(labelsShown === defaultNodeLabelsShown
      ? {}
      : { labels: { show: labelsShown } }),
    ...(nodes?.encoding ? { encoding: nodes.encoding } : {}),
  }
  return Object.keys(next).length > 0 ? next : undefined
}

/** the one color `color` paints every key of `keys`, undefined where it holds none */
export function constantByKey(
  color: PartColor | undefined,
  keys: readonly string[],
) {
  const value = constantColor(color)
  return value === undefined
    ? undefined
    : new Map(keys.map(key => [key, value] as const))
}
