import { hostTheme, watchHostTheme } from './hostTheme.ts'

import type { AnyModel, Render } from '@anywidget/types'
import type {
  AlignmentMarkSpec,
  Cell,
  Clade,
  Branches,
  ColumnTrackSpec,
  Feature,
  FeatureEncodingSpec,
  Highlight,
  Labels,
  MSAViewerProps,
  MountedViewer,
  MsaSelection,
  Nodes,
  Region,
  Residues,
  ResidueMapping,
  RowCoordinates,
  RowDataInput,
  FacetSpec,
  RowPanelSpec,
  Rows,
  Viewport,
  mount,
} from 'react-msaview'

/** the traits of jbrowsemsa.MSAView, as they arrive from the kernel */
export interface Traits {
  msa: string
  tree: string
  gff: string
  msa_url: string
  tree_url: string
  gff_url: string
  msa_filehandle: FileLocation | null
  tree_filehandle: FileLocation | null
  gff_filehandle: FileLocation | null
  residues: Residues | null
  height: number | null
  col_width: number | null
  row_height: number | null
  allowed_gappyness: number | null
  highlights: Highlight[]
  features: Feature[]
  highlight_columns: number[]
  clades: Clade[]
  column_tracks: ColumnTrackSpec[]
  residue_mappings: ResidueMapping[]
  row_coordinates: RowCoordinates[]
  row_data: RowDataInput
  labels: Labels | null
  branches: Branches | null
  nodes: Nodes | null
  encoding: FeatureEncodingSpec | null
  row_panels: RowPanelSpec[]
  rows: Rows | null
  facet: FacetSpec | null
  marks: AlignmentMarkSpec[] | null
  relative_to: string | null
  region: Region | null
  selection: MsaSelection | null
  trim_to_selection: boolean
  draw_tree: boolean
  tree_area_width: number | null
  show_branch_len: boolean
  hide_header: boolean
  theme: 'auto' | 'light' | 'dark' | Exclude<MSAViewerProps['theme'], string>
  clicked: Cell | null
  viewport: Viewport | null
  /** the 11.x keyword arguments by their prop names, for the viewer's lift */
  _retired: Record<string, unknown>
}

type Model = AnyModel<Traits>
type FileLocation = NonNullable<MSAViewerProps['msaFilehandle']>

export const INPUT_TRAITS = [
  'msa',
  'tree',
  'gff',
  'msa_url',
  'tree_url',
  'gff_url',
  'msa_filehandle',
  'tree_filehandle',
  'gff_filehandle',
  'residues',
  'height',
  'col_width',
  'row_height',
  'allowed_gappyness',
  'highlights',
  'features',
  'highlight_columns',
  'clades',
  'column_tracks',
  'residue_mappings',
  'row_coordinates',
  'row_data',
  'labels',
  'branches',
  'nodes',
  'encoding',
  'row_panels',
  'rows',
  'facet',
  'marks',
  'relative_to',
  'region',
  'selection',
  'trim_to_selection',
  'draw_tree',
  'tree_area_width',
  'show_branch_len',
  'hide_header',
  'theme',
] as const

// the kernel sends traitlets' None as null, and MSAViewer reads an absent prop
// as "keep the default"
function optional<T>(value: T | null | '') {
  return value === null || value === '' ? undefined : value
}

export function propsFromModel(model: Model, doc?: Document): MSAViewerProps {
  const theme = model.get('theme')
  return {
    ...model.get('_retired'),
    msa: optional(model.get('msa')),
    tree: optional(model.get('tree')),
    gff: optional(model.get('gff')),
    msaUrl: optional(model.get('msa_url')),
    treeUrl: optional(model.get('tree_url')),
    gffUrl: optional(model.get('gff_url')),
    msaFilehandle: optional(model.get('msa_filehandle')),
    treeFilehandle: optional(model.get('tree_filehandle')),
    gffFilehandle: optional(model.get('gff_filehandle')),
    residues: optional(model.get('residues')),
    height: optional(model.get('height')),
    colWidth: optional(model.get('col_width')),
    rowHeight: optional(model.get('row_height')),
    allowedGappyness: optional(model.get('allowed_gappyness')),
    highlights: model.get('highlights'),
    features: model.get('features'),
    highlightColumns: model.get('highlight_columns'),
    clades: model.get('clades'),
    columnTracks: model.get('column_tracks'),
    residueMappings: model.get('residue_mappings'),
    rowCoordinates: model.get('row_coordinates'),
    rowData: model.get('row_data'),
    labels: optional(model.get('labels')),
    branches: optional(model.get('branches')),
    nodes: optional(model.get('nodes')),
    encoding: optional(model.get('encoding')),
    rowPanels: model.get('row_panels'),
    rows: optional(model.get('rows')),
    facet: optional(model.get('facet')),
    marks: optional(model.get('marks')),
    relativeTo: optional(model.get('relative_to')),
    region: optional(model.get('region')),
    selection: optional(model.get('selection')),
    trimToSelection: model.get('trim_to_selection'),
    drawTree: model.get('draw_tree'),
    treeAreaWidth: optional(model.get('tree_area_width')),
    showBranchLen: model.get('show_branch_len'),
    hideHeader: model.get('hide_header'),
    theme: theme === 'auto' ? hostTheme(doc) : theme,
  }
}

function report<K extends 'clicked' | 'viewport' | 'selection'>(
  model: Model,
  trait: K,
  value: Traits[K] | undefined,
) {
  model.set(trait, value ?? null)
  model.save_changes()
}

// a drag passes through many column ranges a second, scrolling or selecting,
// and each report is a comm message to the kernel, so the viewport and the
// selection go out once the drag settles
const SETTLE_MS = 150

function showError(el: HTMLElement, e: unknown) {
  const box = document.createElement('pre')
  box.style.cssText =
    'margin:0;padding:8px;white-space:pre-wrap;font:12px monospace;' +
    'color:#a00;background:#fff5f5;border:1px solid #a00'
  box.textContent = `jbrowsemsa failed to render\n\n${e instanceof Error ? (e.stack ?? e.message) : String(e)}`
  el.append(box)
}

export const createRender =
  (mountViewer: typeof mount): Render<Traits> =>
  ({ model, el }) => {
    let settle: ReturnType<typeof setTimeout> | undefined
    let settleSelection: ReturnType<typeof setTimeout> | undefined
    let viewer: MountedViewer
    try {
      viewer = mountViewer(el, {
        ...propsFromModel(model),
        onCellClick: cell => {
          report(model, 'clicked', cell)
        },
        onViewportChange: viewport => {
          clearTimeout(settle)
          settle = setTimeout(() => {
            report(model, 'viewport', viewport)
          }, SETTLE_MS)
        },
        // selection is also an input trait, so the report comes back as the
        // prop, which the viewer compares by content and leaves in place
        onSelectionChange: selection => {
          clearTimeout(settleSelection)
          settleSelection = setTimeout(() => {
            report(model, 'selection', selection)
          }, SETTLE_MS)
        },
      })
    } catch (e) {
      console.error(e)
      showError(el, e)
      return undefined
    }

    const update = () => {
      viewer.update(propsFromModel(model))
    }
    for (const trait of INPUT_TRAITS) {
      model.on(`change:${trait}`, update)
    }
    const stopWatchingTheme = watchHostTheme(() => {
      if (model.get('theme') === 'auto') {
        update()
      }
    })

    return () => {
      clearTimeout(settle)
      clearTimeout(settleSelection)
      stopWatchingTheme()
      for (const trait of INPUT_TRAITS) {
        model.off(`change:${trait}`, update)
      }
      viewer.destroy()
    }
  }
