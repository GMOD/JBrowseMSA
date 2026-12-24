// Per-column residue counts for an alignment, stored as a flat typed array
// instead of one `Record<string, number>` per column. Column statistics are the
// hottest computation in the viewer (they feed conservation, ClustalX coloring,
// consensus and the hover tooltip), and the object-per-column form spent all of
// its time on megamorphic string-keyed property increments: 1000x5000 residues
// took ~1.6s to tally that way versus ~35ms here.
//
// Each column owns a fixed stride of counter slots. Slots 1-26 are A-Z (case
// folded), plus a slot each for the two gap characters, '*', and anything else.

const SLOTS = 32
const DASH = 27
const DOT = 28
const STAR = 29
const OTHER = 30

const A = 'A'.charCodeAt(0)
const Z = 'Z'.charCodeAt(0)
const a = 'a'.charCodeAt(0)
const z = 'z'.charCodeAt(0)

// charCode -> slot. A plain `code & 31` would fold digits and punctuation onto
// letter slots ('0' onto 'P'), so the mapping is an explicit table.
const slotOfCode = new Uint8Array(128).fill(OTHER)
for (let c = A; c <= Z; c++) {
  slotOfCode[c] = c - A + 1
}
for (let c = a; c <= z; c++) {
  slotOfCode[c] = c - a + 1
}
slotOfCode['-'.charCodeAt(0)] = DASH
slotOfCode['.'.charCodeAt(0)] = DOT
slotOfCode['*'.charCodeAt(0)] = STAR

const letterOfSlot = Array.from({ length: SLOTS }, (_, slot) =>
  slot >= 1 && slot <= 26 ? String.fromCharCode(A + slot - 1) : '',
)
letterOfSlot[DASH] = '-'
letterOfSlot[DOT] = '.'
letterOfSlot[STAR] = '*'
letterOfSlot[OTHER] = '?'

function slotOf(code: number) {
  return code < 128 ? slotOfCode[code]! : OTHER
}

function isGapSlot(slot: number) {
  return slot === DASH || slot === DOT
}

// Rows are tallied this many columns at a time. A column's counters fill two
// cache lines, so a pass along a 30,000-column row touches 4 MB, and tallying
// 2,000 of them in one pass took four times as long as in blocks of 512.
const TALLY_BLOCK = 512

export class ColumnCounts {
  readonly numColumns: number
  private readonly counts: Uint32Array
  // per-column residue+gap totals
  readonly totals: Uint32Array

  constructor(numColumns: number) {
    this.numColumns = numColumns
    this.counts = new Uint32Array(numColumns * SLOTS)
    this.totals = new Uint32Array(numColumns)
  }

  /** tallies rows, counting the columns past a short row's end as gaps */
  addRows(rows: readonly string[]) {
    const { counts, totals, numColumns } = this
    for (let start = 0; start < numColumns; start += TALLY_BLOCK) {
      const end = Math.min(start + TALLY_BLOCK, numColumns)
      for (const row of rows) {
        const rowEnd = Math.min(row.length, end)
        for (let col = start; col < rowEnd; col++) {
          counts[col * SLOTS + slotOf(row.charCodeAt(col))]!++
        }
        for (let col = Math.max(rowEnd, start); col < end; col++) {
          counts[col * SLOTS + DASH]!++
        }
      }
    }
    for (let col = 0; col < numColumns; col++) {
      totals[col]! += rows.length
    }
  }

  add(col: number, letter: string) {
    this.counts[col * SLOTS + slotOf(letter.charCodeAt(0))]!++
    this.totals[col]!++
  }

  /** the counts of the columns left once `hidden`, ascending, are taken out */
  withoutColumns(hidden: readonly number[]): ColumnCounts {
    if (hidden.length === 0) {
      return this
    }
    const kept = new ColumnCounts(this.numColumns - hidden.length)
    let from = 0
    let to = 0
    for (const col of [...hidden, this.numColumns]) {
      kept.counts.set(
        this.counts.subarray(from * SLOTS, col * SLOTS),
        to * SLOTS,
      )
      kept.totals.set(this.totals.subarray(from, col), to)
      to += col - from
      from = col + 1
    }
    return kept
  }

  total(col: number) {
    return this.totals[col] ?? 0
  }

  count(col: number, letter: string) {
    return this.counts[col * SLOTS + slotOf(letter.charCodeAt(0))] ?? 0
  }

  gapCount(col: number) {
    const base = col * SLOTS
    return (this.counts[base + DASH] ?? 0) + (this.counts[base + DOT] ?? 0)
  }

  /**
   * Visits every non-gap residue present in a column. Slots with a zero count
   * are skipped, so this is ~the number of distinct residues, not 32.
   */
  forEachResidue(col: number, cb: (slot: number, count: number) => void) {
    const { counts } = this
    const base = col * SLOTS
    for (let slot = 1; slot < SLOTS; slot++) {
      const count = counts[base + slot]!
      if (count > 0 && !isGapSlot(slot)) {
        cb(slot, count)
      }
    }
  }

  /**
   * Shannon entropy of a column in bits, taken over its non-gap residues only:
   * a column of two residues and eight gaps is a two-way choice, not a ten-way
   * one, and gap occupancy is accounted for separately by every caller. 0 for
   * an all-gap column.
   */
  entropy(col: number) {
    const nonGapTotal = this.total(col) - this.gapCount(col)
    if (nonGapTotal === 0) {
      return 0
    }
    let entropy = 0
    this.forEachResidue(col, (_slot, count) => {
      const freq = count / nonGapTotal
      entropy -= freq * Math.log2(freq)
    })
    return entropy
  }

  /** non-gap [letter, count] pairs for one column, for display */
  residueEntries(col: number) {
    const entries: [string, number][] = []
    this.forEachResidue(col, (slot, count) => {
      entries.push([letterOfSlot[slot]!, count])
    })
    return entries
  }

  /** how often each non-gap letter appears anywhere in the alignment */
  get letterTotals() {
    const totals = new Float64Array(SLOTS)
    for (const [i, count] of this.counts.entries()) {
      totals[i % SLOTS]! += count
    }
    return new Map(
      letterOfSlot.flatMap((letter, slot) =>
        slot > 0 && totals[slot]! > 0 && !isGapSlot(slot)
          ? [[letter, totals[slot]!] as const]
          : [],
      ),
    )
  }

  /** the distinct non-gap letters appearing anywhere in the alignment */
  get lettersPresent() {
    return new Set(this.letterTotals.keys())
  }
}

export function letterOfResidueSlot(slot: number) {
  return letterOfSlot[slot]!
}

export function residueSlotOfLetter(letter: string) {
  return slotOf(letter.charCodeAt(0))
}

export const numResidueSlots = SLOTS

/**
 * Tally counts from alignment rows (gapped sequence strings, one per row). The
 * column count defaults to the longest row, and a shorter row counts as gapped
 * to the end.
 */
export function columnCountsFromRows(
  rows: string[],
  numColumns = rows.reduce((max, row) => Math.max(max, row.length), 0),
) {
  const counts = new ColumnCounts(numColumns)
  counts.addRows(rows)
  return counts
}

/**
 * Tally counts from column strings (one string per column, listing that
 * column's residues top to bottom). Convenient for tests and for callers that
 * already think column-wise.
 */
export function columnCountsFromColumns(columns: string[]) {
  const counts = new ColumnCounts(columns.length)
  for (const [col, column] of columns.entries()) {
    for (const letter of column) {
      counts.add(col, letter)
    }
  }
  return counts
}
