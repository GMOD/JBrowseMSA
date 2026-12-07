import { readsAsAnother, sharedPrefix } from './labelIndex.ts'

import type { LabelIndex } from './labelIndex.ts'

export const ellipsis = '…'

const separator = /[\s|/_\-.:;,]/

// a cut that keeps fewer characters than this leaves both halves too short to
// read, so it keeps the start instead
const minMiddleCut = 10

// the most characters a middle cut adds to a side to keep a segment whole, or
// drops from it to end on a separator
const maxFragment = 2

function trimStartSeparators(text: string) {
  let start = 0
  while (start < text.length && separator.test(text[start]!)) {
    start++
  }
  return text.slice(start)
}

function trimEndSeparators(text: string) {
  let end = text.length
  while (end > 0 && separator.test(text[end - 1]!)) {
    end--
  }
  return text.slice(0, end)
}

const isSeparator = (text: string, i: number) =>
  i >= 0 && i < text.length && separator.test(text[i]!)

// the first of `positions` where `found` holds, else `fallback`
function firstWhere(
  positions: number[],
  found: (i: number) => boolean,
  fallback: number,
) {
  return positions.find(found) ?? fallback
}

const steps = (from: number, step: number, count = maxFragment) =>
  Array.from({ length: count }, (_, k) => from + step * k)

// A middle cut landing a character or two into a segment moves to that
// segment's edge: it grows to take the whole segment where that costs a
// character or two, so IL2RA_HUMAN keeps its I and CN/2016 its C, and
// otherwise drops the stray letters, so ground_squirrel_european does not
// read l_european. The fit shortens the other side to pay for a growth, and a
// tip label's cut is checked against the other tips, so a dropped letter
// never leaves two rows reading the same.
function snapHeadEnd(text: string, headEnd: number) {
  return headEnd >= text.length || isSeparator(text, headEnd)
    ? headEnd
    : firstWhere(
        steps(headEnd + 1, 1),
        i => isSeparator(text, i),
        firstWhere(
          steps(headEnd - 1, -1, maxFragment + 1),
          i => isSeparator(text, i),
          headEnd,
        ),
      )
}

function snapTailStart(text: string, tailStart: number) {
  return tailStart <= 0 || isSeparator(text, tailStart - 1)
    ? tailStart
    : firstWhere(
        steps(tailStart - 1, -1),
        i => i > 0 && isSeparator(text, i - 1),
        firstWhere(
          steps(tailStart, 1, maxFragment + 1),
          i => isSeparator(text, i),
          tailStart,
        ),
      )
}

/** a cut, and how many characters of the label's start and end it shows */
interface Cut {
  text: string
  head: number
  tail: number
}

function joinCut(head: string, tail: string): Cut {
  const shownHead = trimEndSeparators(head)
  const shownTail = trimStartSeparators(tail)
  return {
    text: shownHead + ellipsis + shownTail,
    head: shownHead.length,
    tail: shownTail.length,
  }
}

// every character that fits, since a start snapped back to a separator can
// leave two rows reading the same, SRC_HUMAN and SRC_MOUSE both as SRC…
function cutEnd(text: string, kept: number) {
  return joinCut(text.slice(0, kept), '')
}

// the start without a last segment of a letter or two, OK649659… where it
// read OK649659|A…, for a tip label whose cut is checked against the other
// tips
function cutEndAtSegment(text: string, kept: number) {
  const start = trimEndSeparators(text.slice(0, kept))
  const end = firstWhere(
    steps(start.length - 1, -1, maxFragment + 1),
    i => i > 0 && isSeparator(start, i),
    start.length,
  )
  return joinCut(start.slice(0, end), '')
}

/**
 * The first and last characters of `text`, `kept` in all, around an
 * ellipsis, with the separators beside it dropped; `tailLength` of them from
 * the end, half by default
 */
function cutMiddle(
  text: string,
  kept: number,
  tailLength = Math.floor(kept / 2),
) {
  const tailStart = snapTailStart(text, text.length - tailLength)
  const headEnd = Math.max(
    0,
    Math.min(tailStart, snapHeadEnd(text, kept - (text.length - tailStart))),
  )
  return joinCut(text.slice(0, headEnd), text.slice(tailStart))
}

/**
 * At most `kept` characters of `text` from the segment holding `at`, ending
 * at the last whole segment, between ellipses, for a label whose start and
 * end it shares with others
 */
function cutWindow(text: string, kept: number, at: number) {
  let start = Math.min(at, text.length)
  while (
    start > 0 &&
    at - start < kept / 2 &&
    !separator.test(text[start - 1]!)
  ) {
    start--
  }
  let end = Math.min(text.length, start + kept)
  if (end < text.length && !separator.test(text[end]!)) {
    for (let i = end - 1; i > at; i--) {
      if (separator.test(text[i]!)) {
        end = i
        break
      }
    }
  }
  const shown = trimEndSeparators(trimStartSeparators(text.slice(start, end)))
  return {
    text:
      (start > 0 ? ellipsis : '') + shown + (end < text.length ? ellipsis : ''),
    head: start === 0 ? shown.length : 0,
    tail: end === text.length ? shown.length : 0,
  }
}

// the start a cut keeps short when it gives its room to the end
const shortHead = 4

/**
 * The cut to draw at `kept` characters: the usual one where no other label of
 * the set reads the same, else one keeping more of its start, one keeping
 * more of its end, or the stretch where it first differs from the label
 * sharing most of its start
 */
function distinctCut(
  text: string,
  kept: number,
  usual: Cut,
  others: LabelIndex,
) {
  const tellsApart = (cut: Cut) =>
    !readsAsAnother(
      others,
      text,
      text.slice(0, cut.head),
      text.slice(text.length - cut.tail),
    )
  return (
    [
      usual,
      cutEndAtSegment(text, kept),
      cutEnd(text, kept),
      cutMiddle(text, kept, Math.max(0, kept - shortHead)),
    ].find(tellsApart) ?? cutWindow(text, kept - 1, sharedPrefix(others, text))
  )
}

/**
 * `text` cut to at most `room` px with an ellipsis. A name made of segments,
 * such as `UniProt|P01589|IL2RA_HUMAN` or `GII.P16-GII.4/US/2016`, keeps both
 * ends, so a trailing species, year or gene suffix survives the cut. A single
 * word, or a cut too deep to leave a readable start and end, keeps the start:
 * `Zebrafish` reads `Zebr…`, where a middle cut left `Ze…sh`. A number keeps
 * none of its digits, since any part of it reads as another number.
 *
 * Given the set the label belongs to, the cut keeps it apart from the others:
 * where both ends are shared, as in `RSV-A/BID-V8320/2002|A|2002` beside
 * `RSV-A/BID-V7345/2002|A|2002`, it shows where they differ, `…V8320…`,
 * rather than two `RSV-A…2002`.
 */
export function ellipsize(
  measure: (text: string) => number,
  text: string,
  room: number,
  others?: LabelIndex,
) {
  const width = measure(text)
  if (width <= room) {
    return { text, width }
  }
  const segmented = separator.test(text.trim())
  const numeric = /^[-+]?(\d{1,3}(,\d{3})+|\d*)(\.\d+)?(e[-+]?\d+)?%?$/i.test(
    text.trim(),
  )
  for (
    let n = numeric ? 0 : Math.floor((text.length * room) / width);
    n >= 0;
    n--
  ) {
    const usual =
      segmented && n >= minMiddleCut ? cutMiddle(text, n) : cutEnd(text, n)
    const usualWidth = measure(usual.text)
    if (usualWidth <= room) {
      const cut = others && n > 0 ? distinctCut(text, n, usual, others) : usual
      const cutWidth = cut === usual ? usualWidth : measure(cut.text)
      return cutWidth <= room
        ? { text: cut.text, width: cutWidth }
        : { text: usual.text, width: usualWidth }
    }
  }
  return { text: '', width: 0 }
}
