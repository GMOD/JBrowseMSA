import type { MsaViewModel } from '../../model.ts'
import type { ResidueChannelName } from '../../residues.ts'

/**
 * The color a residue channel gives each cell, resolved once per block:
 * `fill` the cell's, `color` the letter's, by default the channel a host
 * painting another view reads. A channel `residues` leaves out colors
 * nothing. Reading only the channel's own column table leaves the other
 * per-column tables uncomputed.
 */
export function tileColorFn(
  model: MsaViewModel,
  channel: ResidueChannelName = model.residueChannel,
) {
  const dynamic = model.resolvedResidues[channel]?.dynamic
  const table = model.residueTables[channel]
  return dynamic === 'clustalx_protein_dynamic'
    ? clustalXColor(model)
    : dynamic === 'blosum62_dynamic'
      ? similarityColor(model)
      : dynamic === 'percent_identity_dynamic'
        ? consensusColor(model)
        : (_col: number, letter: string) => table?.[letter]
}

function clustalXColor({ colClustalX }: MsaViewModel) {
  return (col: number, letter: string) => colClustalX[col]![letter]
}

function similarityColor({ colSimilarity }: MsaViewModel) {
  return (col: number, letter: string) => colSimilarity[col]![letter]
}

function consensusColor({ colConsensus }: MsaViewModel) {
  return (col: number, letter: string) => {
    const consensus = colConsensus[col]!
    return letter === consensus.letter ? consensus.color : undefined
  }
}

/**
 * The table the cells' channel colors from: a dynamic scheme's per-column
 * table, or the letter table of a static scheme or of a `domain`. A cache of
 * rendered cells keys on its identity.
 */
export function tileColorTable(model: MsaViewModel) {
  const dynamic = model.resolvedResidues.fill?.dynamic
  return dynamic === 'clustalx_protein_dynamic'
    ? model.colClustalX
    : dynamic === 'blosum62_dynamic'
      ? model.colSimilarity
      : dynamic === 'percent_identity_dynamic'
        ? model.colConsensus
        : model.residueTables.fill
}
