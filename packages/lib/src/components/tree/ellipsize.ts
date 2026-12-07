export const ellipsis = '…'

const separator = /[\s|/_\-.:;,]/

// a cut that keeps fewer characters than this leaves both halves too short to
// read, so it keeps the start instead
const minMiddleCut = 10

// the most characters a middle cut adds to a side to keep a segment whole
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

// A middle cut landing a character or two short of a segment's end, or past
// its start, grows to take the whole segment, so IL2RA_HUMAN keeps its I and
// CN/2016 its C. It never drops characters to reach a separator: those are
// often what tells two rows apart. The fit then shortens the other side.
function snapHeadEnd(text: string, headEnd: number) {
  let end = headEnd
  if (headEnd < text.length && !separator.test(text[headEnd]!)) {
    for (let i = headEnd + 1; i <= headEnd + maxFragment; i++) {
      if (i < text.length && separator.test(text[i]!)) {
        end = i
        break
      }
    }
  }
  return end
}

function snapTailStart(text: string, tailStart: number) {
  let start = tailStart
  if (tailStart > 0 && !separator.test(text[tailStart - 1]!)) {
    for (let i = tailStart - 1; i >= tailStart - maxFragment; i--) {
      if (i > 0 && separator.test(text[i - 1]!)) {
        start = i
        break
      }
    }
  }
  return start
}

// every character that fits, since a start snapped back to a separator can
// leave two rows reading the same, SRC_HUMAN and SRC_MOUSE both as SRC…
function cutEnd(text: string, kept: number) {
  return trimEndSeparators(text.slice(0, kept)) + ellipsis
}

/**
 * The first and last characters of `text`, `kept` in all, around an
 * ellipsis, with the separators beside it dropped
 */
function cutMiddle(text: string, kept: number) {
  const tailStart = snapTailStart(text, text.length - Math.floor(kept / 2))
  const headEnd = Math.min(
    tailStart,
    snapHeadEnd(text, kept - (text.length - tailStart)),
  )
  return (
    trimEndSeparators(text.slice(0, headEnd)) +
    ellipsis +
    trimStartSeparators(text.slice(tailStart))
  )
}

/**
 * `text` cut to at most `room` px with an ellipsis. A name made of segments,
 * such as `UniProt|P01589|IL2RA_HUMAN` or `GII.P16-GII.4/US/2016`, keeps both
 * ends, so a trailing species, year or gene suffix survives the cut. A single
 * word, or a cut too deep to leave a readable start and end, keeps the start:
 * `Zebrafish` reads `Zebr…`, where a middle cut left `Ze…sh`. A number keeps
 * none of its digits, since any part of it reads as another number.
 */
export function ellipsize(
  measure: (text: string) => number,
  text: string,
  room: number,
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
    const truncated =
      segmented && n >= minMiddleCut ? cutMiddle(text, n) : cutEnd(text, n)
    const truncatedWidth = measure(truncated)
    if (truncatedWidth <= room) {
      return { text: truncated, width: truncatedWidth }
    }
  }
  return { text: '', width: 0 }
}
