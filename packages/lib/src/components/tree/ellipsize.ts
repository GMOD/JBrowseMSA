export const ellipsis = '…'

const separator = /[\s|/_\-.:;,]/

// a cut that keeps fewer characters than this leaves both halves too short to
// read, so it keeps the start instead
const minMiddleCut = 10

// the most characters of a segment a cut may leave beside the ellipsis before
// it drops them for the separator they belong to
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

function cutEnd(text: string, kept: number) {
  return trimEndSeparators(text.slice(0, kept)) + ellipsis
}

/**
 * The first and last characters of `text`, `kept` in all, around an ellipsis.
 * A cut landing a character or two into a segment moves to the separator
 * before or after that segment, so neither side ends on a stray letter, and
 * the separators beside the ellipsis go.
 */
function cutMiddle(text: string, kept: number) {
  const tailLength = Math.floor(kept / 2)
  let tailStart = text.length - tailLength
  if (!separator.test(text[tailStart - 1]!)) {
    for (let i = tailStart; i <= tailStart + maxFragment; i++) {
      if (i < text.length && separator.test(text[i]!)) {
        tailStart = i
        break
      }
    }
  }
  let headEnd = kept - (text.length - tailStart)
  if (!separator.test(text[headEnd]!)) {
    for (let i = headEnd - 1; i >= headEnd - 1 - maxFragment; i--) {
      if (i > 0 && separator.test(text[i]!)) {
        headEnd = i
        break
      }
    }
  }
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
