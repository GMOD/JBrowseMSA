import { clamp } from '@jbrowse/core/util'
import { colord, extend } from 'colord'
import a11yPlugin from 'colord/plugins/a11y'
import namesPlugin from 'colord/plugins/names'

import type { Theme } from '@mui/material'

extend([namesPlugin, a11yPlugin])

const contrastAdjustCache = new Map<string, string>()

// Adjusts a background-tile color until it meets WCAG AA (4.5:1) contrast
// against `bg`, so it can be used as letter text in letter-color mode.
// Darkens on light backgrounds, lightens on dark backgrounds.
export function adjustColorForContrast(color: string, bg: string): string {
  const cacheKey = `${color}|${bg}`
  const cached = contrastAdjustCache.get(cacheKey)
  if (cached !== undefined) {
    return cached
  }
  let c = colord(color)
  if (!c.isReadable(bg)) {
    const bgIsDark = colord(bg).luminance() < 0.5
    for (let i = 0; i < 40 && !c.isReadable(bg); i++) {
      c = bgIsDark ? c.lighten(0.05) : c.darken(0.05)
    }
  }
  const result = c.toHex()
  contrastAdjustCache.set(cacheKey, result)
  return result
}

// a wash over the alignment or the tree: a color carrying its own alpha draws
// at that alpha, and one with none takes `alpha` so the marks under it stay
// readable. A color colord cannot read, such as oklch(), draws as given
export function withAlpha(color: string, alpha: number) {
  const parsed = colord(color)
  return parsed.isValid() && parsed.alpha() === 1
    ? parsed.alpha(alpha).toRgbString()
    : color
}

export function outlineColor(fill: string) {
  return colord(fill).darken(0.1).toHex()
}

export function transform<T>(
  obj: Record<string, T>,
  cb: (arg0: [string, T]) => [string, T],
) {
  return Object.fromEntries(Object.entries(obj).map(cb))
}

const contrastTextCaches = new WeakMap<Theme, Map<string, string>>()

/**
 * Readable letter color over a given cell color, memoized per theme.
 *
 * Keyed by cell color, since a dynamic scheme has no letter->color table; this
 * covers static schemes and a track's own `colors` too. An uncolored cell gets
 * the theme's text color, which stays readable in the dark theme.
 */
export function contrastTextFn(theme: Theme) {
  let cache = contrastTextCaches.get(theme)
  if (!cache) {
    cache = new Map()
    contrastTextCaches.set(theme, cache)
  }
  const fallback = theme.palette.text.primary
  return (color: string | undefined) => {
    if (!color) {
      return fallback
    }
    const hit = cache.get(color)
    if (hit !== undefined) {
      return hit
    }
    const out = theme.palette.getContrastText(colord(color).toHex())
    cache.set(color, out)
    return out
  }
}

/**
 * the hidden columns of a view that keeps only columns `start` (inclusive) to
 * `end` (exclusive) of `width`: every column outside them, and `blanks` inside
 */
export function trimBlanks(
  blanks: number[],
  start: number,
  end: number,
  width: number,
) {
  return [
    ...Array.from({ length: start }, (_, i) => i),
    ...blanks.filter(col => col >= start && col < end),
    ...Array.from({ length: Math.max(0, width - end) }, (_, i) => end + i),
  ]
}

/** `blanks` between `start` and `end`, renumbered from `start` */
export function blanksWithin(blanks: number[], start: number, end: number) {
  return blanks.filter(col => col >= start && col < end).map(col => col - start)
}

export function dropBlanks<T>(blanks: number[], arr: T[]) {
  if (blanks.length === 0) {
    return arr
  }
  const set = new Set(blanks)
  return arr.filter((_, i) => !set.has(i))
}

export function skipBlanks(blanks: number[], str: string) {
  if (blanks.length === 0) {
    return str
  }
  const chunks = []
  let lastEnd = 0
  for (const blankIdx of blanks) {
    if (blankIdx > lastEnd) {
      chunks.push(str.slice(lastEnd, blankIdx))
    }
    lastEnd = blankIdx + 1
  }
  if (lastEnd < str.length) {
    chunks.push(str.slice(lastEnd))
  }
  return chunks.join('')
}

export function computeRowInsertions(blanks: number[], seq: string) {
  const insertions: { pos: number; letters: string }[] = []
  const blanksLen = blanks.length
  let displayPos = 0
  let blankIdx = 0
  let currentInsertPos = -1
  let letterChars: string[] = []
  for (let i = 0; i < seq.length; i++) {
    if (blankIdx < blanksLen && blanks[blankIdx] === i) {
      // bit trick: (code - 45) >>> 0 <= 1 checks for '-' (45) or '.' (46)
      if (!((seq.charCodeAt(i) - 45) >>> 0 <= 1)) {
        if (currentInsertPos === displayPos) {
          letterChars.push(seq[i]!)
        } else {
          if (letterChars.length > 0) {
            insertions.push({
              pos: currentInsertPos,
              letters: letterChars.join(''),
            })
          }
          currentInsertPos = displayPos
          letterChars = [seq[i]!]
        }
      }
      blankIdx++
    } else {
      displayPos++
    }
  }
  if (letterChars.length > 0) {
    insertions.push({ pos: currentInsertPos, letters: letterChars.join('') })
  }
  return insertions
}

/** sorted integers as inclusive [first, last] runs of consecutive values */
export function consecutiveRuns(sorted: number[]) {
  const runs: [number, number][] = []
  for (const n of sorted) {
    const last = runs.at(-1)
    if (last && n <= last[1] + 1) {
      last[1] = Math.max(last[1], n)
    } else {
      runs.push([n, n])
    }
  }
  return runs
}

export function len(a: { end: number; start: number }) {
  return a.end - a.start
}

/** reads computeds so a reaction observes them, which keeps them cached */
export function readComputed(..._values: unknown[]) {}

export function nonEmpty(text: string | undefined) {
  return text === '' ? undefined : text
}

export function clampedSpan(
  a: number,
  b: number,
  last: number,
): [number, number] {
  const x = clamp(a, 0, last)
  const y = clamp(b, 0, last)
  return x <= y ? [x, y] : [y, x]
}

export function devicePixelRatioQuery() {
  return window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
}
