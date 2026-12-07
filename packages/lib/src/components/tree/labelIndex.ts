/** A set of labels sorted once, to ask which of them a cut could read as */
export interface LabelIndex {
  sorted: string[]
}

// past this many labels sharing a cut's start, the cut counts as one more of
// them rather than checking each
const maxCandidates = 64

export function labelIndex(labels: Iterable<string>): LabelIndex {
  return { sorted: [...new Set(labels)].toSorted() }
}

function firstAtLeast(sorted: string[], key: string) {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sorted[mid]! < key) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  return lo
}

function sharedStart(a: string, b: string) {
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n]) {
    n++
  }
  return n
}

/**
 * How many characters `label` shares from its start with the label of the
 * set sharing the most; sorting puts that label beside it
 */
export function sharedPrefix({ sorted }: LabelIndex, label: string) {
  const i = firstAtLeast(sorted, label)
  return Math.max(
    i > 0 ? sharedStart(label, sorted[i - 1]!) : 0,
    i + 1 < sorted.length ? sharedStart(label, sorted[i + 1]!) : 0,
  )
}

/**
 * Whether another label of the set starts with `head` and ends with `tail`,
 * so a cut showing just those would read as it too
 */
export function readsAsAnother(
  { sorted }: LabelIndex,
  label: string,
  head: string,
  tail: string,
) {
  let found = false
  let seen = 0
  for (
    let i = firstAtLeast(sorted, head);
    !found && i < sorted.length && sorted[i]!.startsWith(head);
    i++
  ) {
    const other = sorted[i]!
    seen++
    found =
      seen > maxCandidates ||
      (other !== label &&
        other.length >= head.length + tail.length &&
        other.endsWith(tail))
  }
  return found
}
