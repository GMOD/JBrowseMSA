import {
  defaultBranchLengths,
  defaultBranchesShown,
  defaultLabelsShown,
  defaultNodeLabelsShown,
  defaultNodesShown,
} from './constants.ts'
import { constantColor } from './scales.ts'

import type { Branches, LabelAlign, Labels, Nodes, PartColor } from './types.ts'

/** `value` where it is a boolean, else `fallback` */
export function booleanOr(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback
}

/** `value` where it is a finite number, else `fallback` */
export function numberOr(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** `value` where it names a side, else `fallback` */
export function sideOr(value: unknown, fallback: LabelAlign): LabelAlign {
  return value === 'left' || value === 'right' ? value : fallback
}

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

/**
 * `labels` showing per `show` and aligned per `align`, each left out at its
 * default, and undefined where nothing is left
 */
export function labelsWith(
  labels: Labels | undefined,
  show: boolean,
  align: LabelAlign,
  defaultAlign: LabelAlign,
) {
  const next: Labels = {
    ...(show === defaultLabelsShown ? {} : { show }),
    ...(align === defaultAlign ? {} : { align }),
    ...(labels?.encoding ? { encoding: labels.encoding } : {}),
  }
  return Object.keys(next).length > 0 ? next : undefined
}

/**
 * `branches` showing per `show` and laid out by their lengths per `lengths`,
 * each left out at its default, and undefined where nothing is left
 */
export function branchesWith(
  branches: Branches | undefined,
  show: boolean,
  lengths: boolean,
) {
  const next: Branches = {
    ...(show === defaultBranchesShown ? {} : { show }),
    ...(lengths === defaultBranchLengths ? {} : { lengths }),
    ...(branches?.encoding ? { encoding: branches.encoding } : {}),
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
