import BaseMSA from './BaseMSA.ts'
import { fastaSniff, toRecords } from './fastaRecords.ts'

import type { MSATrack } from '../types.ts'
import type { FastaRecord } from './fastaRecords.ts'

/**
 * A3M Format Parser
 *
 * The A3M format consists of aligned FASTA, in which alignments are shown with:
 * - Inserts as lowercase characters
 * - Matches as uppercase characters
 * - Deletions as '-'
 * - Gaps aligned to inserts as '.'
 *
 * Note that gaps aligned to inserts can be omitted in the A3M format.
 *
 * Example:
 * >query
 * ETESMKTVRIREKIKKFLGDRPRNTAEILEHINSTMRHGTTSQQLGNVLSKDKDIVKVGYIKRSGILSGGYDICEWATRNWVAEHCPEWTE
 * >seq1
 * ----MRTTRLRQKIKKFLNERGeANTTEILEHVNSTMRHGTTPQQLGNVLSKDKDILKVATTKRGGALSGRYEICVWTLRP-----------
 *
 * In the above, 'e' after 'G' in seq1 is a lowercase insert.
 *
 * @see https://yanglab.qd.sdu.edu.cn/trRosetta/msa_format.html
 */

const CODE_A = 65 // 'A'
const CODE_Z = 90 // 'Z'
const CODE_a = 97 // 'a'
const CODE_z = 122 // 'z'
const CODE_DASH = 45 // '-'

function isLower(code: number): boolean {
  return code >= CODE_a && code <= CODE_z
}

function isMatch(code: number): boolean {
  return (code >= CODE_A && code <= CODE_Z) || code === CODE_DASH
}

interface ParsedRow {
  // one entry per match column, in order
  matches: string[]
  // inserts[k] is the run of insert residues sitting immediately BEFORE match
  // column k, already uppercased; inserts[matches.length] holds the trailing
  // run. An insert must never consume a match column, or a row that opens with
  // an insert falls a column out of register with every other row.
  inserts: string[]
}

function parseRow(seq: string): ParsedRow {
  const matches: string[] = []
  const inserts = ['']

  for (const ch of seq) {
    const code = ch.charCodeAt(0)
    if (isMatch(code)) {
      matches.push(ch)
      inserts.push('')
    } else if (isLower(code)) {
      inserts[inserts.length - 1] += ch.toUpperCase()
    }
    // '.' is padding aligned to some other row's insert, and anything else is
    // unrecognized -- neither carries alignment information
  }

  return { matches, inserts }
}

// The records HH-suite's addss.pl and hhblits write ahead of the query: a
// structure state, a confidence or a DSSP letter for each match column
const structureRecord = /^(ss_pred|ss_conf|ss_dssp|sa_dssp|aa_dssp)$/

const helixAndStrand = { H: '#f4a6a6', E: '#f7d774' }

function splitStructure(records: FastaRecord[]) {
  return {
    sequences: records.filter(r => !structureRecord.test(r.id)),
    structure: records.filter(r => structureRecord.test(r.id)),
  }
}

export default class A3mMSA extends BaseMSA {
  private structureTracks: MSATrack[]

  constructor(input: string | FastaRecord[]) {
    const { sequences, structure } = splitStructure(toRecords(input))
    const { rows, matchColumns, width } = expandA3M(sequences.map(r => r.seq))
    super(sequences.map((r, i) => [r.id, rows[i]!]))
    for (const { id, repeats } of sequences) {
      if (repeats) {
        this.addRepeats(id, repeats)
      }
    }
    this.structureTracks = structure.map(({ id, seq }) => ({
      id: `a3m-${id}`,
      name: id,
      data: spreadOverMatches(seq, matchColumns, width),
      customColorScheme:
        id === 'ss_pred' || id === 'ss_dssp' ? helixAndStrand : {},
    }))
  }

  /** one text track per HH-suite structure record */
  get tracks() {
    return this.structureTracks
  }

  static sniff(input: string | FastaRecord[]): boolean {
    if (typeof input === 'string' && !fastaSniff(input)) {
      return false
    }

    const { sequences, structure } = splitStructure(toRecords(input))
    const seqs = sequences.map(r => r.seq).filter(s => !!s)

    // HH-suite's structure records are written in A3M alone
    if (structure.length > 0) {
      return seqs.length > 0
    }

    if (seqs.length < 2) {
      return false
    }

    // A true aligned FASTA (e.g. impg's fasta-aln output from soft-masked
    // references) has all rows the same total length. A3M's defining feature is
    // variable-length rows, since lowercase inserts live outside the fixed match
    // grid. So equal-length rows are an alignment, not A3M, even when lowercase
    // soft-masking is present.
    if (new Set(seqs.map(s => s.length)).size === 1) {
      return false
    }

    let hasLowercase = false
    let matchCount: number | undefined
    for (const seq of seqs) {
      let matches = 0
      for (let i = 0; i < seq.length; i++) {
        const code = seq.charCodeAt(i)
        if (isMatch(code)) {
          matches++
        } else if (isLower(code)) {
          hasLowercase = true
        }
      }
      if (matchCount !== undefined && matches !== matchCount) {
        return false
      }
      matchCount = matches
    }
    return hasLowercase
  }
}

/**
 * Expand A3M rows into a rectangular alignment: every insert slot is widened to
 * the longest insert any row places there, and rows without one are padded with
 * '.' so all rows stay in register. `matchColumns` holds the column each match
 * position lands in.
 */
function expandA3M(rawSeqs: string[]) {
  const parsed = rawSeqs.map(parseRow)
  // a loop, not Math.max(...): an a3m from an hhblits search routinely carries
  // six figures of hits, and spreading one argument per row throws
  // "Maximum call stack size exceeded" somewhere past ~125k of them
  let numPositions = 0
  for (const { matches } of parsed) {
    numPositions = Math.max(numPositions, matches.length)
  }

  // one insert slot before each match column, plus one trailing slot
  const maxInserts = new Array<number>(numPositions + 1).fill(0)
  for (const { inserts } of parsed) {
    for (const [pos, ins] of inserts.entries()) {
      maxInserts[pos] = Math.max(maxInserts[pos]!, ins.length)
    }
  }

  const matchColumns: number[] = []
  let width = 0
  for (const [pos, slot] of maxInserts.entries()) {
    width += slot
    if (pos < numPositions) {
      matchColumns.push(width)
      width++
    }
  }

  const rows = parsed.map(({ matches, inserts }) => {
    const result: string[] = []
    for (let pos = 0; pos <= numPositions; pos++) {
      const ins = inserts[pos] ?? ''
      result.push(ins, '.'.repeat(maxInserts[pos]! - ins.length))
      if (pos < numPositions) {
        // a row with fewer match columns than the widest is padded out
        result.push(matches[pos] ?? '-')
      }
    }
    return result.join('')
  })
  return { rows, matchColumns, width }
}

/** a structure record's characters in the columns its match positions take */
function spreadOverMatches(
  text: string,
  matchColumns: number[],
  width: number,
) {
  const result = new Array<string>(width).fill('.')
  let pos = 0
  for (const ch of text) {
    // the query's inserts are lowercase in its structure records too
    if (!isLower(ch.charCodeAt(0)) && pos < matchColumns.length) {
      result[matchColumns[pos]!] = ch
      pos++
    }
  }
  return result.join('')
}
