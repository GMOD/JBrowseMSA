import { types } from '@jbrowse/mobx-state-tree'

import { defaultOverviewHeight, defaultOverviewShown } from '../constants.ts'
import { booleanOr, numberOr } from '../parts.ts'

import type { Overview } from '../types.ts'

/**
 * #stateModel Tree
 */
export function TreeModelF() {
  return types
    .model({
      /**
       * #property
       * width of the area the tree and its labels draw in, px. Undefined fits
       * the area to the labels and the tree; `effectiveTreeAreaWidth` reads
       * the width either way
       */
      treeAreaWidth: types.maybe(types.number),

      /**
       * #property
       * width of the tree within the tree area, px. Undefined gives the tree
       * the area less the labels; `effectiveTreeWidth` reads the width either
       * way
       */
      treeWidth: types.maybe(types.number),

      /**
       * #property
       * the whole tree drawn small above the tree panel, with the focused
       * subtree boxed: `show` draws it, and `height` is its band's height in
       * px. A click on it focuses the subtree under the pointer
       */
      overview: types.frozen<Overview | undefined>(),
    })
    .views(self => ({
      /**
       * #getter
       * whether the tree overview draws, `overview.show`, false where unset
       */
      get overviewShown() {
        return booleanOr(self.overview?.show, defaultOverviewShown)
      },
      /**
       * #getter
       * the tree overview band's height in px, `overview.height`, else the
       * default
       */
      get overviewHeight() {
        return numberOr(self.overview?.height, defaultOverviewHeight)
      },
    }))
    .actions(self => ({
      /**
       * #action
       * set the tree area width, px, or undefined to fit it to the labels and
       * the tree. The tree then fills the area less the labels
       */
      setTreeAreaWidth(n: number | undefined) {
        self.treeAreaWidth = n === undefined ? undefined : Math.round(n)
        self.treeWidth = undefined
      },
      /**
       * #action
       * set the tree width, px, or undefined to fill the tree area less the
       * labels
       */
      setTreeWidth(n: number | undefined) {
        self.treeWidth = n === undefined ? undefined : Math.round(n)
      },

      /**
       * #action
       * draw or hide the tree overview, `overview.show`
       */
      setOverviewShown(show: boolean) {
        const { height } = self.overview ?? {}
        const next = {
          ...(show === defaultOverviewShown ? {} : { show }),
          ...(height === undefined ? {} : { height }),
        }
        self.overview = Object.keys(next).length > 0 ? next : undefined
      },
    }))
}
