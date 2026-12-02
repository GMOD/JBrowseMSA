import { types } from '@jbrowse/mobx-state-tree'

import { defaultShowColumnStats } from '../constants.ts'
import { defaultResidueEncoding, normalResidues } from '../residues.ts'
import { stripDefault } from '../stripDefault.ts'

import type { CellsFilledBy, Residues } from '../residues.ts'
import type { MSAFormat } from 'msa-parsers'

const msaFormats: MSAFormat[] = ['stockholm', 'a3m', 'fasta', 'emf', 'clustal']

/**
 * #stateModel MSAModel
 */
export function MSAModelF(defaultResidues: Residues = {}) {
  return types
    .model({
      /**
       * #property
       * the residues, `{encoding: {fill, color}}`: `fill` paints each cell and
       * `color` each letter, each the letter through a scheme or a `domain`
       * and `range`. A `fill` reading `feature`, the default, gives the cells
       * to the feature marks while one draws a feature.
       * `resolvedResidues` has each channel in effect. See docs/layers.md
       */
      residues: stripDefault(types.frozen<Residues>(), defaultResidues),

      /**
       * #property
       * show a tooltip with the hovered column's value for a track while
       * hovering that track: the conservation scores, the logo's composition,
       * an arc's partner columns
       */
      showColumnStats: stripDefault(types.boolean, defaultShowColumnStats),

      /**
       * #property
       * force the MSA data to be parsed as a specific format instead of relying
       * on auto-detection (which is ambiguous between e.g. fasta and a3m)
       */
      msaFormat: types.maybe(
        types.enumeration<MSAFormat>('MSAFormat', msaFormats),
      ),
    })
    .views(() => ({
      /**
       * #getter
       * what fills the cells in the default `residues`: `marks` for a `fill`
       * reading `feature`, `residues` for one reading `letter`, and `none`
       * where it colors the letters alone
       */
      get defaultCellsFilledBy(): CellsFilledBy {
        const { fill } = defaultResidues.encoding ?? defaultResidueEncoding
        return fill ? (fill.field === 'letter' ? 'residues' : 'marks') : 'none'
      },
    }))
    .actions(self => ({
      /**
       * #action
       * replace the residues, kept as `normalResidues` writes them
       */
      setResidues(residues: Residues) {
        self.residues = normalResidues(residues, defaultResidues)
      },

      /**
       * #action
       */
      setShowColumnStats(arg: boolean) {
        self.showColumnStats = arg
      },

      /**
       * #action
       * force a specific MSA parser, or pass undefined to auto-detect
       */
      setMSAFormat(arg?: MSAFormat) {
        self.msaFormat = arg
      },
    }))
}
