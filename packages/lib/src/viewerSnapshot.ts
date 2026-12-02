import { createJBrowseTheme } from '@jbrowse/core/ui/theme'

import { liftSnapshot, liftedKeys } from './liftSpellings.ts'
import { facetOf } from './rowTransform.ts'

import type { MSAViewerProps } from './components/MSAViewer.tsx'
import type { Residues } from './residues.ts'
import type {
  AlignmentMarkSpec,
  Branches,
  FeatureEncodingSpec,
  Highlight,
  Labels,
  Nodes,
  RowFacet,
  Rows,
} from './types.ts'

/**
 * The `highlightColumns` prop as `highlights`: one `{start, end}` per run of
 * adjacent 1-based alignment columns
 */
export function columnHighlights(columns: number[] = []) {
  const sorted = [...new Set(columns)].toSorted((a, b) => a - b)
  const runs: { start: number; end: number }[] = []
  for (const column of sorted) {
    const last = runs.at(-1)
    if (last?.end === column - 1) {
      last.end = column
    } else {
      runs.push({ start: column, end: column })
    }
  }
  return runs
}

export function viewerHighlights({
  highlights = [],
  highlightColumns,
}: Pick<MSAViewerProps, 'highlights' | 'highlightColumns'>): Highlight[] {
  return [...highlights, ...columnHighlights(highlightColumns)]
}

function urlLocation(uri: string | undefined) {
  return uri ? { uri, locationType: 'UriLocation' as const } : undefined
}

/** each filehandle prop, or the URL prop standing in for it */
export function fileLocations({
  msaFilehandle,
  treeFilehandle,
  gffFilehandle,
  msaUrl,
  treeUrl,
  gffUrl,
}: MSAViewerProps) {
  return {
    msaFilehandle: msaFilehandle ?? urlLocation(msaUrl),
    treeFilehandle: treeFilehandle ?? urlLocation(treeUrl),
    gffFilehandle: gffFilehandle ?? urlLocation(gffUrl),
  }
}

export function resolveTheme(theme: MSAViewerProps['theme']) {
  return createJBrowseTheme(
    theme === 'dark'
      ? { palette: { mode: 'dark' } }
      : typeof theme === 'object'
        ? theme
        : undefined,
  )
}

/**
 * The 11.x props, such as `residueColor`, `encodings` and `rowTransform`, as
 * a caller still writing them sends them, for the model's lift to read
 */
function retiredProps(props: MSAViewerProps) {
  return Object.fromEntries(
    Object.entries(props).filter(
      ([key, value]) => liftedKeys.has(key) && value !== undefined,
    ),
  )
}

/** a lifted part, an object the model reads member by member */
function isPart<T extends object>(value: unknown): value is T {
  return typeof value === 'object' && value !== null
}

function partOf<T extends object>(value: unknown) {
  return isPart<T>(value) ? value : undefined
}

/**
 * Each part the props draw: its 12.0 prop with the 11.x props that lift into
 * it, as the model reads them from the snapshot `viewerSnapshot` makes
 */
export function viewerParts(props: MSAViewerProps) {
  const { residues, labels, branches, nodes, encoding, rows, facet, marks } =
    props
  const written = { residues, labels, branches, nodes, encoding, rows, marks }
  const lifted: Record<string, unknown> = liftSnapshot(
    {
      ...retiredProps(props),
      ...Object.fromEntries(
        Object.entries(written).filter(([, value]) => value !== undefined),
      ),
      ...(facet ? { facet: facetOf(facet) } : {}),
    },
    {},
  )
  return {
    residues: partOf<Residues>(lifted.residues),
    labels: partOf<Labels>(lifted.labels),
    branches: partOf<Branches>(lifted.branches),
    nodes: partOf<Nodes>(lifted.nodes),
    encoding: partOf<FeatureEncodingSpec>(lifted.encoding),
    rows: partOf<Rows>(lifted.rows),
    facet: partOf<RowFacet>(lifted.facet),
    marks: partOf<AlignmentMarkSpec[]>(lifted.marks),
  }
}

/**
 * The model snapshot `MSAViewer` creates from its props. The CLI's `--props`
 * reads the same JSON the R and Python widgets send, so a figure exported
 * headlessly draws what the widget drew. An 11.x prop reaches the snapshot
 * as it is, and the model reads it into its 12.0 spelling.
 */
export function viewerSnapshot(props: MSAViewerProps) {
  const {
    msa,
    tree,
    gff,
    rowData,
    residues,
    height,
    colWidth,
    rowHeight,
    allowedGappyness,
    highlightColumns,
    highlights,
    features,
    selection,
    trimToSelection,
    clades,
    relativeTo,
    columnTracks,
    residueMappings,
    rowCoordinates,
    labels,
    branches,
    nodes,
    encoding,
    rowPanels,
    rows,
    facet,
    marks,
    treeAreaWidth,
    region,
  } = props
  const { msaFilehandle, treeFilehandle, gffFilehandle } = fileLocations(props)
  return {
    type: 'MsaView' as const,
    ...retiredProps(props),
    ...(msa || tree || gff || rowData
      ? {
          data: {
            msa: msa ?? '',
            tree: tree ?? '',
            gff,
            // the row table is stored as this JSON string, which is what a
            // shared URL and the size limit already cover
            ...(rowData ? { treeMetadata: JSON.stringify(rowData) } : {}),
          },
        }
      : {}),
    ...(msaFilehandle ? { msaFilehandle } : {}),
    ...(treeFilehandle ? { treeFilehandle } : {}),
    ...(gffFilehandle ? { gffFilehandle } : {}),
    ...(residues ? { residues } : {}),
    ...(height ? { height } : {}),
    ...(colWidth ? { colWidth } : {}),
    ...(rowHeight ? { rowHeight } : {}),
    ...(allowedGappyness !== undefined ? { allowedGappyness } : {}),
    ...(highlights || highlightColumns
      ? { highlights: viewerHighlights({ highlights, highlightColumns }) }
      : {}),
    ...(features ? { features } : {}),
    ...(selection ? { selection } : {}),
    ...(trimToSelection !== undefined ? { trimToSelection } : {}),
    ...(clades ? { clades } : {}),
    ...(relativeTo ? { relativeTo } : {}),
    ...(columnTracks ? { columnTracks } : {}),
    ...(residueMappings ? { residueMappings } : {}),
    ...(rowCoordinates ? { rowCoordinates } : {}),
    ...(labels ? { labels } : {}),
    ...(branches ? { branches } : {}),
    ...(nodes ? { nodes } : {}),
    ...(encoding ? { encoding } : {}),
    ...(rowPanels ? { rowPanels } : {}),
    ...(rows ? { rows } : {}),
    ...(facet ? { facet: facetOf(facet) } : {}),
    ...(marks ? { marks } : {}),
    ...(treeAreaWidth ? { treeAreaWidth } : {}),
    ...(region ? { region } : {}),
  }
}
