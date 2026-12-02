import { types } from '@jbrowse/mobx-state-tree'

import { defaultShowColumnStats } from '../constants.ts'
import { stripDefault } from '../stripDefault.ts'

import type { Residues } from '../residues.ts'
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
       * and `range`. With `encoding` left out the cells take the default
       * scheme while no feature mark draws a feature, and the marks take them
       * while one does. `resolvedResidues` has each channel in effect. See
       * docs/layers.md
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
    .actions(self => ({
      /**
       * #action
       */
      setResidues(residues: Residues) {
        self.residues = residues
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
