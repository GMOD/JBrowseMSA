import type {
  ResidueMapping,
  ResidueMappingProblem,
  ResidueSegment,
} from './types.ts'

// A segment is a 1:1 run. A segment whose sides differ in length is malformed,
// and the lookups treat it like an uncovered position.
function sameLength(segment: ResidueSegment) {
  return (
    segment.rowEnd - segment.rowStart ===
    segment.structEnd - segment.structStart
  )
}

/** why a mapping does not fit a row of `residues` residues, or undefined */
function rowProblem(
  { rowLength, segments }: ResidueMapping,
  residues: number | undefined,
) {
  if (residues === undefined) {
    return 'no such row in the alignment'
  }
  if (rowLength !== undefined && rowLength !== residues) {
    return `computed against a ${rowLength}-residue row; this one has ${residues}`
  }
  const overrun = segments.find(
    segment => segment.rowEnd > residues || segment.rowStart < 1,
  )
  return overrun
    ? `segment ${overrun.rowStart}-${overrun.rowEnd} does not fit a ${residues}-residue row`
    : undefined
}

/**
 * What is wrong with a mapping onto a row of `residues` residues, undefined
 * for a row the alignment does not have: one `mapping` problem where it does
 * not fit the row, else a `segment` problem per malformed segment
 */
export function mappingProblems(
  mapping: ResidueMapping,
  residues: number | undefined,
): ResidueMappingProblem[] {
  const where = { row: mapping.row, structureId: mapping.structure.id }
  const reason = rowProblem(mapping, residues)
  return reason === undefined
    ? mapping.segments
        .filter(segment => !sameLength(segment))
        .map(({ rowStart, rowEnd, structStart, structEnd }) => ({
          ...where,
          scope: 'segment',
          reason: `segment ${rowStart}-${rowEnd} maps to ${structStart}-${structEnd}, which is a different length`,
        }))
    : [{ ...where, scope: 'mapping', reason }]
}

/**
 * The mapping without its malformed segments, or undefined where it does not
 * fit a row of `residues` residues
 */
export function usableMapping(
  mapping: ResidueMapping,
  residues: number | undefined,
): ResidueMapping | undefined {
  return rowProblem(mapping, residues) === undefined
    ? { ...mapping, segments: mapping.segments.filter(sameLength) }
    : undefined
}
