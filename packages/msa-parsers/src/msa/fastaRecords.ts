export interface FastaRecord {
  id: string
  seq: string
  /** how many later records gave the same id, which are left out */
  repeats?: number
}

// a `>` record, optionally after `#` header lines such as ColabFold's `#8\t1`
export function fastaSniff(text: string) {
  return /^(#.*\n)*>/.test(text)
}

/**
 * Split FASTA-style text (shared by the FASTA and A3M parsers) into records.
 *
 * A record starts at a `>` that begins a line, so a `>` inside a defline
 * (`x->y`, HGVS `c.1799T>A`) stays part of it, and anything before the first
 * record (ColabFold's `#8\t1` header) is skipped. The id is the first word of
 * the defline, so `> name` reads as `name`, and a defline with no word names
 * its record `unnamed_N` after its position in the file. A repeated id keeps
 * the first record: ids index the row data, so emitting the id twice would
 * render a phantom duplicate row showing the last record's residues. The first
 * counts them in `repeats`.
 */
export function splitFastaRecords(text: string): FastaRecord[] {
  const records: FastaRecord[] = []
  const seen = new Map<string, FastaRecord>()
  let current: { id: string; lines: string[] } | undefined

  const flush = () => {
    if (current) {
      const first = seen.get(current.id)
      if (first) {
        first.repeats = (first.repeats ?? 0) + 1
      } else {
        const record = {
          id: current.id,
          seq: current.lines.join('').replaceAll(/\s/g, ''),
        }
        seen.set(current.id, record)
        records.push(record)
      }
    }
  }

  let count = 0
  for (const line of text.split('\n')) {
    if (line.startsWith('>')) {
      flush()
      count++
      const id = /^>\s*(\S+)/.exec(line)?.[1] ?? `unnamed_${count}`
      current = { id, lines: [] }
    } else {
      current?.lines.push(line)
    }
  }
  flush()

  return records
}

export function toRecords(input: string | FastaRecord[]) {
  return typeof input === 'string' ? splitFastaRecords(input) : input
}
