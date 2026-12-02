import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

import useMeasure from '@jbrowse/core/util/useMeasure'
import { destroy, isAlive } from '@jbrowse/mobx-state-tree'
import { ThemeProvider } from '@mui/material/styles'
import { compareStructural, reaction, when } from 'mobx'

import MSAModelF from '../model.ts'
import {
  fileLocations,
  resolveTheme,
  viewerHighlights,
  viewerSnapshot,
} from '../viewerSnapshot.ts'
import Loading from './Loading.tsx'

import type { MsaViewModel } from '../model.ts'
import type { ResidueColor } from '../residueColor.ts'
import type {
  AlignmentMarkSpec,
  Branches,
  Cell,
  Clade,
  ColumnTrackSpec,
  Feature,
  FeatureEncodingSpec,
  Highlight,
  Labels,
  Nodes,
  MsaSelection,
  Region,
  ResidueMapping,
  RowCoordinates,
  RowDataInput,
  FacetSpec,
  RowPanelSpec,
  Rows,
  Viewport,
} from '../types.ts'
import type { FileLocation as FileLocationType } from '@jbrowse/core/util/types'
import type { ThemeOptions } from '@mui/material/styles'
import type { ForwardedRef } from 'react'

export interface MSAViewerProps {
  msa?: string
  tree?: string
  gff?: string
  msaFilehandle?: FileLocationType
  treeFilehandle?: FileLocationType
  gffFilehandle?: FileLocationType
  /** a URL the viewer fetches the alignment from; `msaFilehandle` wins */
  msaUrl?: string
  /** a URL the viewer fetches the Newick tree from; `treeFilehandle` wins */
  treeUrl?: string
  /** a URL the viewer fetches the GFF from; `gffFilehandle` wins */
  gffUrl?: string
  /**
   * the residue mark's color object, `{channel, field, scale}`: `channel` is
   * `fill` (default), the cell, or `color`, the letter; `field` is `feature`
   * (default), which leaves the cells to the feature `marks` while one draws
   * a feature, or `residue`; `scale` is `{scheme}`, a built-in scheme name, or
   * `{domain, range}`, a color per residue letter that leaves every other
   * letter uncolored (see docs/layers.md)
   */
  residueColor?: ResidueColor
  height?: number
  /** initial per-column pixel width (zoom level) */
  colWidth?: number
  /** initial per-row pixel height */
  rowHeight?: number
  /**
   * hide columns at least this percent gaps (default 100, i.e. hide nothing)
   */
  allowedGappyness?: number
  /**
   * alignment columns, 1-based like `highlights`, drawn as one `{start, end}`
   * highlight per run of adjacent columns
   */
  highlightColumns?: number[]
  /**
   * labeled highlights in 1-based inclusive coordinates: `{start, end}` for
   * alignment columns, `{row, start, end}` for residues of that row, `{rows}`
   * for whole rows, each with an optional `label` and `color`
   */
  highlights?: Highlight[]
  /**
   * features on the rows as data, drawn with the GFF's: `{row, start, end}` in
   * residues of that row, 1-based and inclusive, with an optional `name`,
   * `description`, `type`, `strand` and `color`, and any other field an
   * encoding reads (see docs/layers.md)
   */
  features?: Feature[]
  /**
   * clades of the tree with a mark drawn over them or an op applied to their
   * node: `{mrca, tips, mark}` or `{range, tips, mark}`, where `mark` is
   * `band` or `bracket`, and `{mrca, tips, op}`, where `op` is `collapse`,
   * `focus` or `rotate` (see docs/layers.md)
   */
  clades?: Clade[]
  /** row name to diff every other row against (matches render as ".") */
  relativeTo?: string
  /**
   * tracks supplied as data, each naming its `mark`: per-column bar values,
   * a `rect` of colored cells, a text row, a `link` joining pairs of columns,
   * or spans (see docs/layers.md)
   */
  columnTracks?: ColumnTrackSpec[]
  /** which residue of which structure each row's residues are (see docs/layers.md) */
  residueMappings?: ResidueMapping[]
  /**
   * the coordinate system each row's residues are numbered in,
   * `{row, start, name?}`: residue 1 of `row` is position `start` of `name`,
   * which the ruler, the tooltips and the Go to box print and read (see
   * docs/layers.md)
   */
  rowCoordinates?: RowCoordinates[]
  /** extra fields per row name, such as a lineage or a host (see docs/layers.md) */
  rowData?: RowDataInput
  /**
   * the tip labels: `encoding.color`, a color object over a `rowData` field
   * or `{value}`, paints each label, and `encoding.text: {field}` names the
   * `rowData` field each label draws (see docs/layers.md)
   */
  labels?: Labels
  /**
   * the tree's edges: `encoding.color` paints an edge whose tips all share
   * one value of a `rowData` field (see docs/layers.md)
   */
  branches?: Branches
  /**
   * the tree's internal nodes: `show` draws their bubbles, `labels.show`
   * the labels the Newick file gives them, and `encoding.color` fills the
   * bubbles from the nodes' `support` (see docs/layers.md)
   */
  nodes?: Nodes
  /**
   * what every feature mark, features panel and features track reads where
   * it names none: `color`, a color object over a field of the feature
   * table or `{value}`, and `text: {field}` (see docs/layers.md)
   */
  encoding?: FeatureEncodingSpec
  /**
   * panels between the tree and the alignment:
   * `{mark: 'rect', encoding: {color: {field, scale?, legend?}}}`
   * fills one cell per row from a `rowData` field,
   * `{mark: 'features', coordinates, encoding?: {color?, text?}}` draws the
   * annotation spans per row, `{mark: 'bar' | 'point', encoding: {x: {field, scale?},
   * color?}}` draws a numeric field along an axis, and
   * `{mark: 'text', encoding: {text: {field}, color?}}` prints a field (see
   * docs/layers.md)
   */
  rowPanels?: RowPanelSpec[]
  /**
   * the row axis: `filter` keeps the rows passing every field predicate over
   * `rowData` (`equal`, `lt`, `lte`, `gt`, `gte`, `range`, `oneOf`,
   * `valid`), `sort` lists row names, which lead in that order, and
   * `{field, order}` keys, which order the rest where there is no tree, and
   * `color` washes each row from a `rowData` field through a color object
   * or in one `{value}`, and `tree: {order, root}` sets the order each
   * node's children draw in (`branchLength` by default, `input`,
   * `ladderize` or `ladderizeReverse`) and reroots the tree at the
   * `midpoint` or above an `{outgroup}` of tip names (see docs/layers.md)
   */
  rows?: Rows
  /**
   * bands of rows under a label per value of a `rowData` field:
   * `{field, sort?}`, where `sort` lists the values whose bands lead, or the
   * field name alone (see docs/layers.md)
   */
  facet?: FacetSpec
  /**
   * the feature marks the alignment panel draws over its cells, in drawing
   * order: `{mark: 'features', filter?, encoding?: {color?, text?}, height?,
   * position?}` draws the spans of the features passing every `filter`,
   * `height` pixels tall or `{band}` of the row, or in sub-rows under
   * `position: 'pile'`. Unset draws one mark over every feature, and `[]`
   * draws none (see docs/layers.md)
   */
  marks?: AlignmentMarkSpec[]
  /** draw the phylogenetic tree (default true); false leaves a labels-only gutter */
  drawTree?: boolean
  /** fixed width (px) of the tree/label area; unset fits it to the labels and the tree */
  treeAreaWidth?: number
  /** draw branch lengths (default true); false draws a cladogram */
  showBranchLen?: boolean
  /**
   * a span to zoom and scroll to once the alignment loads, and again whenever
   * it changes: `{row, start, end}` in residues of that row, or `{start, end}`
   * in columns, 1-based and inclusive
   */
  region?: Region
  /**
   * the selected block: `{start, end}` columns of the file, 1-based and
   * inclusive, and `rows` by name, every row where absent
   */
  selection?: MsaSelection
  /** hide every column outside `selection` (default false) */
  trimToSelection?: boolean
  /** leave out the toolbar, for a page drawing its own controls */
  hideHeader?: boolean
  /**
   * 'light' (default), 'dark', or MUI theme options (palette, typography)
   * merged over the JBrowse theme
   */
  theme?: 'light' | 'dark' | ThemeOptions
  /** the cell under the pointer, or undefined when it leaves the alignment */
  onCellHover?: (cell: Cell | undefined) => void
  /** the cell a click pinned, or undefined when a click clears it */
  onCellClick?: (cell: Cell | undefined) => void
  /** the alignment columns on screen, after every scroll, zoom and resize */
  onViewportChange?: (viewport: Viewport | undefined) => void
  /**
   * the selected block, after each change a drag, the header menu, Escape or
   * the `selection` prop makes, or undefined when it clears
   */
  onSelectionChange?: (selection: MsaSelection | undefined) => void
  /**
   * the model the viewer built, for the model API; called again with the new
   * model when msa, tree, msaUrl, treeUrl, msaFilehandle or treeFilehandle
   * changes
   */
  onModel?: (model: MsaViewModel) => void
}

type DataSource = Pick<
  MSAViewerProps,
  'msa' | 'tree' | 'msaFilehandle' | 'treeFilehandle'
>

function sameSource(a: DataSource, b: DataSource) {
  return (
    a.msa === b.msa &&
    a.tree === b.tree &&
    JSON.stringify([a.msaFilehandle, a.treeFilehandle]) ===
      JSON.stringify([b.msaFilehandle, b.treeFilehandle])
  )
}

/**
 * A new alignment or tree needs a new model, so the viewer remounts when one
 * of those props changes and keeps its model across every other change,
 * including a new annotation file. A `ref` holds the current model.
 */
const MSAViewer = forwardRef<MsaViewModel, MSAViewerProps>(
  function MSAViewer(props, ref) {
    const resolved = { ...props, ...fileLocations(props) }
    const { msa, tree, msaFilehandle, treeFilehandle } = resolved
    const source = { msa, tree, msaFilehandle, treeFilehandle }
    const [shown, setShown] = useState({ source, generation: 0 })
    if (!sameSource(shown.source, source)) {
      setShown({ source, generation: shown.generation + 1 })
    }
    return <Viewer key={shown.generation} modelRef={ref} {...resolved} />
  },
)

export default MSAViewer

function useModelReaction<
  K extends 'hoveredCell' | 'clickedCell' | 'viewport' | 'selection',
>(
  model: MsaViewModel,
  key: K,
  handler: ((value: MsaViewModel[K]) => void) | undefined,
) {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  const listening = !!handler
  useEffect(
    () =>
      listening
        ? reaction(
            () => model[key],
            value => {
              latest.current?.(value)
            },
            { equals: compareStructural },
          )
        : undefined,
    [model, key, listening],
  )
}

function isRegion(value: unknown): value is Region {
  return (
    typeof value === 'object' &&
    value !== null &&
    'start' in value &&
    typeof value.start === 'number' &&
    'end' in value &&
    typeof value.end === 'number' &&
    (!('row' in value) ||
      value.row === undefined ||
      typeof value.row === 'string')
  )
}

interface SyncedProp {
  key: (props: MSAViewerProps) => string
  apply: (model: MsaViewModel, props: MSAViewerProps) => void
  inSnapshot?: boolean
}

function plainCopy<T>(value: T): T
function plainCopy(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map(plainCopy)
    : typeof value === 'object' && value !== null
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => [k, plainCopy(v)]),
        )
      : value
}

function propCopy<T>(value: T): T
function propCopy(value: unknown): unknown {
  return value === null ? undefined : plainCopy(value)
}

function synced<T>(
  read: (props: MSAViewerProps) => T,
  apply: (model: MsaViewModel, value: T, props: MSAViewerProps) => void,
  { inSnapshot = false } = {},
): SyncedProp {
  return {
    key: props => JSON.stringify(read(props) ?? null),
    apply: (model, props) => {
      apply(model, propCopy(read(props)), props)
    },
    inSnapshot,
  }
}

function ifSet<T>(set: (model: MsaViewModel, value: T) => void) {
  return (model: MsaViewModel, value: T | undefined) => {
    if (value !== undefined) {
      set(model, value)
    }
  }
}

/**
 * How each prop reaches the mounted model. `inSnapshot` marks a prop the
 * snapshot already applied, so only a later change reaches its setter.
 */
const syncedProps = [
  synced(
    p => p.height,
    ifSet((m, v) => {
      m.setHeight(v)
    }),
  ),
  synced(
    p => p.colWidth,
    ifSet((m, v) => {
      m.setColWidth(v)
    }),
  ),
  synced(
    p => p.rowHeight,
    ifSet((m, v) => {
      m.setRowHeight(v)
    }),
  ),
  synced(
    p => p.allowedGappyness,
    ifSet((m, v) => {
      m.setAllowedGappyness(v)
    }),
  ),
  synced(
    p => p.drawTree,
    ifSet((m, v) => {
      m.setDrawTree(v)
    }),
  ),
  synced(
    p => p.treeAreaWidth,
    ifSet((m, v) => {
      m.setTreeAreaWidth(v)
    }),
  ),
  synced(
    p => p.showBranchLen,
    ifSet((m, v) => {
      m.setShowBranchLen(v)
    }),
  ),
  synced(
    p => !!p.hideHeader,
    (m, v) => {
      m.setHideHeader(v)
    },
  ),
  synced(
    p => p.relativeTo,
    (m, v) => {
      m.drawRelativeTo(v)
    },
  ),
  synced(
    p => p.gffFilehandle,
    (m, location, { gff }) => {
      m.setGFFFilehandle(location)
      if (!location) {
        m.setGFF(gff)
      }
    },
    { inSnapshot: true },
  ),
  synced(
    p => p.gff,
    (m, v) => {
      m.setGFF(v)
    },
    { inSnapshot: true },
  ),
  synced(
    p => p.residueColor,
    ifSet((m, v) => {
      m.setResidueColor(v)
    }),
  ),
  synced(viewerHighlights, (m, v) => {
    m.setHighlights(v)
  }),
  synced(
    p => p.features ?? [],
    (m, v) => {
      m.setFeatures(v)
    },
  ),
  synced(
    p => p.selection,
    (m, v, props) => {
      m.setSelection(v)
      if (props.trimToSelection !== undefined) {
        m.setTrimToSelection(props.trimToSelection)
      }
    },
  ),
  synced(
    p => p.trimToSelection,
    ifSet((m, v) => {
      m.setTrimToSelection(v)
    }),
  ),
  synced(
    p => p.clades ?? [],
    (m, v) => {
      m.setClades(v)
    },
  ),
  synced(
    p => p.columnTracks ?? [],
    (m, v) => {
      m.setColumnTracks(v)
    },
  ),
  synced(
    p => p.residueMappings ?? [],
    (m, v) => {
      m.setResidueMappings(v)
    },
  ),
  synced(
    p => p.rowCoordinates ?? [],
    (m, v) => {
      m.setRowCoordinates(v)
    },
  ),
  synced(
    p => p.rowData,
    (m, table) => {
      if (table && Object.keys(table).length) {
        m.setRowData(table)
      }
    },
  ),
  synced(
    p => p.labels,
    (m, v) => {
      m.setLabels(v)
    },
  ),
  synced(
    p => p.branches,
    (m, v) => {
      m.setBranches(v)
    },
  ),
  synced(
    p => p.nodes,
    (m, v) => {
      m.setNodes(v)
    },
  ),
  synced(
    p => p.encoding,
    (m, v) => {
      m.setEncoding(v)
    },
  ),
  synced(
    p => p.rowPanels ?? [],
    (m, v) => {
      m.setRowPanels(v)
    },
  ),
  synced(
    p => p.rows,
    (m, v) => {
      m.setRows(v)
    },
  ),
  synced(
    p => p.facet,
    (m, v) => {
      m.setFacet(v)
    },
  ),
  synced(
    p => p.marks,
    (m, v) => {
      m.setMarks(v)
    },
  ),
]

/**
 * Applies each prop whose content changed since the last render. Comparing
 * JSON keys lets a host pass a freshly computed array every render, and
 * applying only a changed prop keeps a change made inside the viewer across
 * the host's next render. The model receives a copy, never the host's
 * own object.
 */
function useSyncedProps(model: MsaViewModel, props: MSAViewerProps) {
  const applied = useRef<string[] | undefined>(undefined)
  useEffect(() => {
    const keys = syncedProps.map(({ key }) => key(props))
    applied.current ??= syncedProps.map(({ inSnapshot }, i) =>
      inSnapshot ? keys[i]! : '',
    )
    const last = applied.current
    syncedProps.forEach(({ apply }, i) => {
      const key = keys[i]!
      if (last[i] !== key) {
        last[i] = key
        apply(model, props)
      }
    })
  })
}

function Viewer({
  modelRef,
  ...props
}: MSAViewerProps & { modelRef: ForwardedRef<MsaViewModel> }) {
  const {
    region,
    theme,
    onCellHover,
    onCellClick,
    onViewportChange,
    onSelectionChange,
    onModel,
  } = props
  const [model] = useState(() => {
    const created = MSAModelF().create(viewerSnapshot(props))
    created.setImportForm(false)
    return created
  })

  const destroyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )

  const [ref, { width }] = useMeasure()
  useEffect(() => {
    if (width) {
      model.setWidth(width)
    }
  }, [model, width])

  useSyncedProps(model, props)

  const regionKey = JSON.stringify(region ?? null)
  useEffect(() => {
    const target: unknown = JSON.parse(regionKey)
    return isRegion(target)
      ? when(
          () => model.viewInitialized && model.numColumns > 0,
          () => {
            model.revealRegion(target)
          },
        )
      : undefined
  }, [model, regionKey])

  useModelReaction(model, 'hoveredCell', onCellHover)
  useModelReaction(model, 'clickedCell', onCellClick)
  useModelReaction(model, 'viewport', onViewportChange)
  useModelReaction(model, 'selection', onSelectionChange)

  useImperativeHandle(modelRef, () => model, [model])

  const latestOnModel = useRef(onModel)
  useEffect(() => {
    latestOnModel.current = onModel
  })
  useEffect(() => {
    latestOnModel.current?.(model)
  }, [model, latestOnModel])

  // destroy releases the model's matchMedia listener and fetches. It waits a
  // tick because StrictMode remounts with the same state, and the remount's
  // effect cancels it.
  useEffect(() => {
    if (destroyTimer.current !== undefined) {
      clearTimeout(destroyTimer.current)
      destroyTimer.current = undefined
    }
    return () => {
      destroyTimer.current = setTimeout(() => {
        destroyTimer.current = undefined
        if (isAlive(model)) {
          destroy(model)
        }
      })
    }
  }, [model])

  return (
    <ThemeProvider theme={resolveTheme(theme)}>
      <div ref={ref}>
        <Loading model={model} />
      </div>
    </ThemeProvider>
  )
}
