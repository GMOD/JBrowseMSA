import { sum } from '@jbrowse/core/util'

// the two-base IUPAC codes keep an ambiguous read nucleotide; the three-base
// ones (B, D, H, V) are common amino acids, so they don't
const ambiguous = ['N', 'R', 'Y', 'K', 'M', 'S', 'W']
const dna = new Set(['A', 'C', 'G', 'T', ...ambiguous])
const rna = new Set(['A', 'C', 'G', 'U', ...ambiguous])
const bases = ['A', 'C', 'G', 'T', 'U', 'N']

// the share of plain bases that makes letters beside a `?` nucleotide. A short
// protein can spell itself in the ambiguity codes, as MKAS does, and about half
// of its letters would be bases by chance
const minBases = 0.75

/**
 * The alphabet an alignment is written in, from how often each letter appears.
 * A `?`, which phylogenetics writes for missing data, is left out of the
 * letters, and then they have to be mostly bases to read as nucleotide.
 */
export function sequenceTypeOf(totals: ReadonlyMap<string, number>) {
  const letters = [...totals].filter(([letter]) => letter !== '?')
  const all = sum(letters.map(([, count]) => count))
  const plain = sum(bases.map(letter => totals.get(letter) ?? 0))
  const spells = (alphabet: Set<string>) =>
    all > 0 &&
    letters.every(([letter]) => alphabet.has(letter)) &&
    (!totals.has('?') || plain >= minBases * all)
  return spells(dna) ? 'dna' : spells(rna) ? 'rna' : 'amino'
}
