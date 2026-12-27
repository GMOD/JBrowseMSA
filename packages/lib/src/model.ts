import { preorder } from '@gmod/newick'
import { clamp, groupBy, notEmpty, sum } from '@jbrowse/core/util'
import { ElementId, FileLocation } from '@jbrowse/core/util/types/mst'
import {
  addDisposer,
  applySnapshot,
  cast,
  getSnapshot,
  isAlive,
  isStateTreeNode,
  getPropertyMembers,
  types,
} from '@jbrowse/mobx-state-tree'
import {
  autorun,
  compareStructural,
  computed,
  reaction,
  transaction,
} from 'mobx'
import {
  buildSeqPosIndex,
  globalColToVisibleCol,
  seqPosOfGlobalCol,
  visibleColToGlobalCol,
  visibleColsBefore,
} from 'msa-coordinates'
import {
  annotationTextToGFF,
  generateNodeIds,
  gffToAnnotations,
  parseGFF,
  parseMSA,
  parseTree,
} from 'msa-parsers'

import {
  alignmentMarks,
  bandsByStart,
  bandsPassing,
  featurePasses,
  markAnnotations,
  markProblems,
  markSpanHeight,
  markedBands,
  marksAtPosition,
  readFilters,
} from './alignmentMarks.ts'
import { blockFasta } from './blockFasta.ts'
import { calculateBlocks } from './calculateBlocks.ts'
import { clustalXColumnColors } from './clustalX.ts'
import { columnCountsFromRows, letterOfResidueSlot } from './columnCounts.ts'
import { columnStats } from './columnStats.ts'
import {
  finiteNumber,
  letterValue,
  numberText,
  paintableColor,
  trackColorChannel,
  trackColorValues,
  trackConstantColor,
  trackLetters,
  trackNumbers,
} from './columnTrackColor.ts'
import { valuePosition } from './components/axis.ts'
import { packDomainLanes } from './components/msa/packDomainLanes.ts'
import { visibleColRange } from './components/msa/visibleColRange.ts'
import {
  headerAxisHeight,
  headerRunsAcross,
} from './components/rowpanels/headerLayout.ts'
import { textPanelPadding } from './components/rowpanels/renderTextPanel.ts'
import {
  highlightLabelFontSize,
  highlightTrackHeight,
  packHighlightBands,
} from './components/tracks/highlightBands.ts'
import {
  coordinateRulerTicks,
  rulerFontSize,
} from './components/tracks/rulerTicks.ts'
import { cladeGutterWidth } from './components/tree/cladeBrackets.ts'
import { labelIndex } from './components/tree/labelIndex.ts'
import { scaleBarLength } from './components/tree/scaleBar.ts'
import { builtInTrackIds, computedTracks } from './computedTracks.ts'
import {
  defaultAllowedGappyness,
  defaultColWidth,
  defaultCurrentAlignment,
  defaultHeight,
  defaultHideGaps,
  defaultRowHeight,
  defaultScrollX,
  defaultScrollY,
  defaultLegendShown,
  defaultShowDomains,
  domainFills,
  fontSizeFor,
  labelFitFontSize,
  labelLineHeight,
  maxCellSize,
  maxFitTreeWidth,
  maxTreeAreaShare,
  maxInlineSnapshotBytes as defaultMaxInlineSnapshotBytes,
  maxNeighborJoiningRows,
  minColWidth,
  minLetterColWidth,
  minLetterRowHeight,
  isSiteType,
  minRowHeight,
  minTreeWidth,
  pxPerTreeDepth,
  resizeHandleWidth,
  rowPanelHeaderHeight,
  rowColorAlpha,
  defaultNodesShown,
  defaultNodeLabelsShown,
  defaultBranchLengths,
  defaultBranchesShown,
  defaultLabelsAlign,
  defaultLabelsShown,
  scrollZoomAxes,
  segmentFeatureTypes,
  segmentShades,
  minDockedViewWidth,
  settingsPanelWidth,
  siteFills,
  treeScaleBarHeight,
  defaultTreeOrder,
  treeOrders,
} from './constants.ts'
import { createPaletteMap } from './createPaletteMap.ts'
import { definedMembers } from './definedMembers.ts'
import { exportFileName } from './exportFileName.ts'
import { featureName, featureValues } from './featureFields.ts'
import {
  drawsRowPanel,
  colorByRow,
  featureColorMap,
  featureLabelMap,
  UNSCALED_FEATURE,
  featurePanelSpans,
  panelFilterWarnings,
  panelLanes,
  rowPanelHeader,
  rowPanelWidth,
  stringFields,
} from './featurePanels.ts'
import { featuresToAnnotations, trackAnnotations } from './featuresLayer.ts'
import { predicateNotices, predicateProblem } from './fieldPredicate.ts'
import { installFilehandleLoader } from './filehandleLoader.ts'
import {
  activeHiddenValues,
  categoryHiddenIn,
  featureHidden,
  toggledCategories,
} from './hiddenCategories.ts'
import {
  find,
  hierarchy,
  isCollapsedClade,
  layoutTree,
  leaves,
  nodeCoveringRows,
} from './hierarchy.ts'
import {
  liftClade,
  liftColumnTrack,
  liftFeatureEncoding,
  liftMarks,
  liftPart,
  liftRowPanel,
  liftRows,
  liftSpellings,
} from './liftSpellings.ts'
import { measureTextCanvas } from './measureTextCanvas.ts'
import { DataModelF } from './model/DataModel.ts'
import { DialogQueueSessionMixin } from './model/DialogQueue.ts'
import { MSAModelF } from './model/msaModel.ts'
import { TreeModelF } from './model/treeModel.ts'
import { calculateNeighborJoiningTree } from './neighborJoining.ts'
import {
  booleanOr,
  branchesWith,
  constantByKey,
  labelsWith,
  nodesWith,
  sideOr,
} from './parts.ts'
import { calculatePropertyConservation } from './propertyConservation.ts'
import { mappingProblems, usableMapping } from './residueMappings.ts'
import {
  letterTable,
  requestedCellsFilledBy,
  residueSchemeWarnings,
  residuesFilledBy,
  residuesWithScale,
  resolveResidues,
} from './residues.ts'
import { coordinatesByRow, positionLabel, residueAt } from './rowCoordinates.ts'
import {
  arrangeRows,
  bandsNotClades,
  facetClades,
  facetOf,
  leadRows,
  passesFilters,
  pruneTree,
  readRows,
  rowsShapeNotes,
  sortKeys,
  tipNames,
  withRowSort,
  withRowTree,
} from './rowTransform.ts'
import { colorProblems, valueScaleProblems } from './scaleProblems.ts'
import {
  colorRecordKey,
  constantColor,
  declarationKey,
  fieldChannel,
  isCategorical,
  namedColor,
  resolveShared,
  scaleKind,
} from './scales.ts'
import { maxBitsFor } from './sequenceLogo.ts'
import { sequenceTypeOf } from './sequenceType.ts'
import {
  blosum62ColumnColors,
  identityColumnColors,
} from './similarityColors.ts'
import { stripDefault } from './stripDefault.ts'
import { treeTips, widestLabel } from './tipLabels.ts'
import {
  buildTreeRoot,
  nodeField,
  outgroupNode,
  resolveClades,
  rootTree,
  tipRange,
} from './treeDisplay.ts'
import {
  cladeWarnings,
  residueFieldWarnings,
  columnTrackWarnings,
  partWarnings,
  rowPanelWarnings,
} from './unreadMembers.ts'
import {
  blanksWithin,
  computeRowInsertions,
  clampedSpan,
  consecutiveRuns,
  devicePixelRatioQuery,
  dropBlanks,
  len,
  nonEmpty,
  readComputed,
  skipBlanks,
  trimBlanks,
  withAlpha,
} from './util.ts'
import {
  barTrackScale,
  defaultPointSize,
  resolveValueScale,
  rowNumbers,
  rowsHolding,
  rowTexts,
  valuePanelAxis,
} from './valuePanels.ts'
import { saveAs } from './vendor/fileSaver.ts'
import { writeNewick } from './writeNewick.ts'
import { parseWuss } from './wuss.ts'
import { takeZoomSnapshot, zoomSnapshotCovers } from './zoomSnapshot.ts'

import type { AlignmentMark, ResolvedMark } from './alignmentMarks.ts'
import type { ColumnStats } from './columnStats.ts'
import type { ValueScale } from './components/axis.ts'
import type { ScrollZoom, ScrollZoomAxis } from './constants.ts'
import type { HierarchyNode } from './hierarchy.ts'
import type { LegendHides, LegendItem, LegendSection } from './legendSpec.ts'
import type { SnapshotInput } from './liftSpellings.ts'
import type { ExportSvgOptions } from './renderToSvg.tsx'
import type {
  CellsFilledBy,
  ResidueChannelName,
  ResidueScale,
  Residues,
} from './residues.ts'
import type { RecordScaleProblem } from './scaleProblems.ts'
import type {
  ColorChannel,
  ColorRecord,
  ColorSpec,
  NamedColor,
  ScaleTable,
  ScaleUse,
  SharedScale,
} from './scales.ts'
import type {
  AlignmentMarkSpec,
  Annotation,
  Arc,
  BasicTrack,
  Cell,
  Clade,
  ResidueMappingProblem,
  ColumnSpan,
  ColumnTrackSpec,
  Branches,
  DomainBand,
  Feature,
  FeatureEncodingSpec,
  FeatureFilter,
  HiddenCategory,
  Highlight,
  LabelAlign,
  Labels,
  Legend,
  Nodes,
  PartColor,
  MsaSelection,
  NodeWithIds,
  Region,
  ResidueMapping,
  ResolvedClade,
  ResolvedPartColor,
  ResolvedFeaturePanel,
  ResolvedRectPanel,
  ResolvedTextPanel,
  ResolvedValuePanel,
  ResolvedHighlight,
  ResolvedSelection,
  ResolvedRowPanel,
  RowCoordinates,
  RowDataInput,
  RowPanelSpec,
  FacetSpec,
  RowFacet,
  RowResidue,
  Rows,
  RowSort,
  StructureResidue,
  TreeOrder,
  TreeRoot,
  TrackKind,
  UnshareableData,
  Viewport,
} from './types.ts'
import type { ZoomSnapshot } from './zoomSnapshot.ts'
import type { FileLocation as FileLocationType } from '@jbrowse/core/util/types'
import type { Instance } from '@jbrowse/mobx-state-tree'
import type { IComputedValue } from 'mobx'

// The height each kind draws at before the user drags a divider. A text track
// is absent: it is one alignment row tall and follows rowHeight, so the zoom
// controls already size it.
export const defaultTrackHeights: Partial<Record<TrackKind, number>> = {
  bar: 40,
  // taller than a bar track: in a 40px stack of four residues each glyph is
  // too short to identify. Twice the height of the tracks above it, so it
  // starts hidden
  logo: 80,
  link: 50,
  ruler: 20,
  rect: 12,
}

// a features track is this tall per lane its overlapping spans pack into,
// which leaves a span room for an 11px label
const featureLaneHeight = 18

// the kinds a divider resizes. The ruler is a fixed scale, and a text track
// follows the vertical zoom.
const resizableKinds = new Set<TrackKind>([
  'bar',
  'logo',
  'link',
  'features',
  'rect',
])

const defaultHiddenTracks = new Set(['sequence-logo', 'position-ruler'])

/**
 * A frozen property whose input, from a snapshot or a setter, `lift` reads
 * into its 13.0 spelling; MST validates what it returns
 */
function lifted<T>(lift: (value: unknown) => unknown) {
  return types.snapshotProcessor(types.frozen<T>(), { preProcessor: lift })
}

const TrackStateModel = types.model('TrackState', {
  show: stripDefault(types.maybe(types.boolean), undefined),
  height: stripDefault(types.maybe(types.number), undefined),
})

interface TrackState {
  show?: boolean
  height?: number
}

interface TrackStates {
  get: (key: string) => TrackState | undefined
  set: (key: string, state: TrackState) => void
  delete: (key: string) => void
}

// an entry holding neither a show choice nor a height leaves the map, so a
// track left at its defaults writes nothing into the snapshot
function writeTrack(tracks: TrackStates, key: string, change: TrackState) {
  const entry = tracks.get(key)
  const next = { show: entry?.show, height: entry?.height, ...change }
  if (next.show === undefined && next.height === undefined) {
    tracks.delete(key)
  } else {
    tracks.set(key, next)
  }
}

// base-pair arcs: one color for nested helices, one for pseudoknots, which cross
// them
const HELIX_ARC = '#4e79a7'
const PSEUDOKNOT_ARC = '#e15759'

const columnTrackBytes = new WeakMap<ColumnTrackSpec, number>()

function columnTrackSize(track: ColumnTrackSpec) {
  let bytes = columnTrackBytes.get(track)
  if (bytes === undefined) {
    bytes = JSON.stringify(track).length
    columnTrackBytes.set(track, bytes)
  }
  return bytes
}

// a data track over this size stays in the live model but leaves the snapshot,
// the same rule DataModel applies to an inline document
function columnTrackSizes(tracks?: readonly ColumnTrackSpec[]) {
  return (tracks ?? []).map(columnTrackSize)
}

function smallColumnTracks(
  tracks: ColumnTrackSpec[] | undefined,
  maxInlineSnapshotBytes: number,
) {
  const sizes = columnTrackSizes(tracks)
  const kept = tracks?.filter((_t, i) => sizes[i]! <= maxInlineSnapshotBytes)
  return kept?.length ? { columnTracks: kept } : {}
}

/**
 * The snapshot properties reset() carries across a return to the import form:
 * display preferences and layout, nothing derived from the loaded file.
 *
 * reset() applies a default snapshot filtered to this list, so any property
 * left off it resets, including downstream composed ones (e.g. the jbrowse
 * plugin's). Of `rows` it carries `tree.order` alone, since the filter, the
 * sort, the color and the root name rows or fields of the loaded file, and
 * of `nodes` it carries `show` and `labels`. Node ids are path-derived
 * (node-0-0-1), so a carried-over `collapsed` or `showOnly` id would match a
 * real node in the next tree and fold it.
 *
 * Exported for modelReset.test.ts.
 */
export const preservedOnReset = new Set([
  'id',
  'type',
  'height',
  'scrollZoom',
  'residues',
  'showColumnStats',
  'treeAreaWidth',
  'treeWidth',
  'overview',
  'tracks',
  'hideGaps',
  'allowedGappyness',
  'legend',
  'embeddedMode',
  'consensusInGaps',
  'keepReferenceColumns',
  'gapsAsLines',
])

// shared empty results, so observers don't see a fresh [] as a change
const noDomains: Annotation[] = []
const noClades: ResolvedClade[] = []
const noWarnings: string[] = []

// a scale's colorOf with the values the reader hid painting nothing
function unhiddenColorOf(
  colorOf: (value: string | undefined) => string | undefined,
  hidden: Set<string> | undefined,
) {
  return hidden
    ? (value: string | undefined) =>
        value !== undefined && hidden.has(value) ? undefined : colorOf(value)
    : colorOf
}

// Newick tools write a colon in a name as an underscore, so a tree's row
// `chr1_100-200` is the GFF's `chr1:100-200`, as FastaMSA.getRow resolves it
function annotationRowName(
  id: string,
  rowNames: ReadonlySet<string> | ReadonlyMap<string, unknown>,
) {
  if (rowNames.has(id)) {
    return id
  }
  const underscored = id.replaceAll(':', '_')
  return rowNames.has(underscored) ? underscored : id
}

// a feature-table or column-track record's values, read without the row
// table or the tree. An alignment mark reads the features its filter passes.
function rowIndependentScaleUse(
  record: ColorRecord,
  allAnnotations: Annotation[],
  shownAnnotations: Annotation[],
): ScaleUse {
  const { field } = record.channel
  const filter = record.table === 'features' ? record.filter : undefined
  return {
    spec: record.channel,
    field,
    table: record.table,
    ...(record.table === 'columns'
      ? { values: record.values }
      : record.table === 'features' && record.annotations
        ? {
            values: featureValues(record.annotations, field),
            shown: featureValues(record.annotations, field),
          }
        : {
            values: featureValues(
              markAnnotations(allAnnotations, filter),
              field,
            ),
            shown: featureValues(
              markAnnotations(shownAnnotations, filter),
              field,
            ),
          }),
  }
}

// seqPos -> column indexes per row, keyed on the parse so they are garbage
// collected with it. A computed would rebuild every row's index when read
// outside a reactive context.
const seqPosIndexCache = new WeakMap<object, Map<string, Int32Array>>()

const inlineAnnotationCache = new WeakMap<object, Annotation[]>()

const gappyColumnsCache = new WeakMap<object, number[]>()

// `columns`, or the list `view` gave last where it holds the same ones, so a
// re-sort or a collapse that hides the same columns redraws no feature
function sameGappyColumns(view: object, columns: number[]) {
  const last = gappyColumnsCache.get(view)
  const kept =
    last?.length === columns.length &&
    last.every((col, i) => col === columns[i])
      ? last
      : columns
  gappyColumnsCache.set(view, kept)
  return kept
}

// the first few names of a warning's list
function firstNames(names: string[]) {
  return `${names.slice(0, 5).join(', ')}${names.length > 5 ? ', …' : ''}`
}

function rowsAnnotated(features: Annotation[], tips: ReadonlySet<string>) {
  return new Set(features.map(a => annotationRowName(a.id, tips)))
}

function inlineAnnotations(msa: { annotations: Annotation[] }) {
  const annotations = inlineAnnotationCache.get(msa) ?? msa.annotations
  inlineAnnotationCache.set(msa, annotations)
  return annotations
}

// A zoom that passes the default cell size stops on it, and one that starts on
// it holds there until the wheel has gathered `zoomDetent` worth of scale, so
// a zoom in or out finds its way back to the default
const zoomDetent = Math.log(1.3)

function detentZoom(
  value: number,
  scale: number,
  home: number,
  held: number,
  min: number,
  canHold: boolean,
) {
  if (value === home && canHold) {
    const total = held + Math.log(scale)
    return Math.abs(total) < zoomDetent
      ? { value, held: total }
      : { value: clamp(home * Math.exp(total), min, maxCellSize), held: 0 }
  }
  const next = clamp(value * scale, min, maxCellSize)
  return (value - home) * (next - home) < 0
    ? { value: home, held: 0 }
    : { value: next, held: 0 }
}

// fitting divides the viewport by the row or column count and multiplies back, so
// an exact fit can land a fraction of a pixel over. A plain `>` would then show
// a scrollbar that shrinks the viewport and leaves a gap.
function overflows(content: number, viewport: number) {
  return content - viewport > 0.5
}

function inRanges(ranges: [number, number][] | undefined, position: number) {
  return !!ranges?.some(([start, end]) => position >= start && position <= end)
}

// the value every one of a node's children reports, or undefined where one of
// them has no value or they disagree
function sharedValue(values: (string | undefined)[]) {
  const [first] = values
  return first !== undefined && values.every(v => v === first)
    ? first
    : undefined
}

type RectPanelScale = Omit<ResolvedRectPanel, 'id' | 'width' | 'offsetX'>
type FeaturePanelScale = Omit<
  ResolvedFeaturePanel,
  'id' | 'width' | 'offsetX' | 'spans'
>
type ValuePanelScale = Omit<
  ResolvedValuePanel,
  'id' | 'width' | 'offsetX' | 'axis'
> & { valueScale: ValueScale }
type TextPanelScale = Omit<ResolvedTextPanel, 'id' | 'width' | 'offsetX'>
type RowPanelScale =
  | RectPanelScale
  | FeaturePanelScale
  | ValuePanelScale
  | TextPanelScale

/**
 * The family and base size the labels, headings and ticks take, ggplot2's
 * `base_family` and `base_size`. Ticks, clade labels and legend items draw
 * at 0.8 of the base, and strip headers, bracket labels, text panels and
 * legend titles at the base. Unset, each keeps its own size and sans-serif.
 * Track labels take the family and the tip labels' size, so the names above
 * the rows read as the names of more rows.
 */
export interface TextStyle {
  family?: string
  size?: number
}

const TEXT_RATIOS = { small: 0.8, base: 1, large: 1.2 }

export type TextRole = keyof typeof TEXT_RATIOS

/**
 * A composing host's own default for each property named, in place of the
 * library's. See `defaults` on the factory below
 */
export interface MsaViewDefaults {
  /** the text style the view starts with, see `setText` */
  text?: TextStyle
  colWidth?: number
  rowHeight?: number
  /** the side the tip labels align to where a view writes no `labels.align` */
  labels?: Pick<Labels, 'align'>
  residues?: Residues
  /** whether each track id named starts shown, as `tracks` spells it */
  tracks?: Record<string, { show?: boolean }>
  consensusInGaps?: boolean
  keepReferenceColumns?: boolean
  gapsAsLines?: boolean
}

/**
 * #stateModel MsaView
 *
 * The main MSAView state model. Holds the loaded alignment, tree, and optional
 * overlay annotations, plus all display state (color scheme, zoom,
 * scroll, collapsed clades). It composes in members from `DialogQueueSessionMixin`,
 * `Tree`, and `MSAModel` (see Inherited members below). Data is loaded reactively
 * from the `msaFilehandle` / `treeFilehandle` / `gffFilehandle` properties, or set
 * directly with `setData`. Most state is persisted into the shareable URL.
 *
 * #example
 * ```js
 * import { MSAModelF } from 'react-msaview'
 * import { types } from '@jbrowse/mobx-state-tree'
 *
 * const RootModel = types.model({ view: types.optional(MSAModelF(), {}) })
 * const root = RootModel.create({})
 * root.view.setData({ msa: '>seq1\nACGT\n>seq2\nACGT' })
 * ```
 *
 * `maxInlineSnapshotBytes` is the largest pasted or local document, and the
 * largest data track, the snapshot keeps; a larger one stays in the live model
 * and `unshareableData` names it, measured against the same limit. The
 * standalone app, whose links carry the snapshot in the URL fragment, raises
 * it. A host that rebuilds the documents itself declares that through
 * `hostRestoresData`, which empties `unshareableData` at any limit:
 * jbrowse-plugin-tview sets the limit to 0 and rebuilds the alignment from
 * reads.
 *
 * `defaults` replaces the library's default for each property it names, so a
 * snapshot leaves out the host's default and keeps any other value, the
 * library's own included. `resetZoom`, `fit` and the zoom detent read the
 * `colWidth` and `rowHeight` given here. A `residues` default is the
 * `residues` a snapshot leaving it out draws, and a `residues` writing no
 * `encoding` draws the default's, so on a host whose cells keep a nucleotide
 * scheme under every mark a view hands the cells to the marks with
 * `residues: {encoding: {fill: {}}}`, a fill reading `feature`.
 * A `tracks` default says which tracks start shown, so a host whose rows
 * have genome coordinates starts with `position-ruler` shown.
 */
function stateModelFactory({
  maxInlineSnapshotBytes = defaultMaxInlineSnapshotBytes,
  defaults = {},
}: { maxInlineSnapshotBytes?: number; defaults?: MsaViewDefaults } = {}) {
  const hostLabelsAlign = defaults.labels?.align ?? defaultLabelsAlign
  const homeColWidth = defaults.colWidth ?? defaultColWidth
  const homeRowHeight = defaults.rowHeight ?? defaultRowHeight
  const startsShown = (id: string) =>
    defaults.tracks?.[id]?.show ?? !defaultHiddenTracks.has(id)
  const trackShown = (tracks: TrackStates, id: string) =>
    tracks.get(id)?.show ?? startsShown(id)
  return types
    .compose(
      DialogQueueSessionMixin(),
      TreeModelF(),
      MSAModelF(defaults.residues),
      types.model('MsaView', {
        /**
         * #property
         * id of view, randomly generated if not provided
         */
        id: ElementId,

        /**
         * #property
         */
        showDomains: stripDefault(types.boolean, defaultShowDomains),
        /**
         * #property
         * the key floating over the top-right of the alignment, which lists
         * every scale's sections: `show: false` collapses it to its button, so
         * a session or figure can open with the residues it covers in view
         */
        legend: types.frozen<Legend | undefined>(),
        /**
         * #property
         */
        hideGaps: stripDefault(types.boolean, defaultHideGaps),
        /**
         * #property
         * hide every column outside `selection`, the way `hideGaps` hides the
         * gappy ones. Without a selection every column shows.
         */
        trimToSelection: stripDefault(types.boolean, false),
        /**
         * #property
         */
        allowedGappyness: stripDefault(types.number, defaultAllowedGappyness),

        /**
         * #property
         * hardcoded view type
         */
        type: types.literal('MsaView'),

        /**
         * #property
         * shortens the toolbar for a host with little room, such as a JBrowse
         * view: File, View, Tools and Help become one menu, Settings an icon,
         * and reset zoom and zoom on scroll stay in View → Zoom
         */
        embeddedMode: stripDefault(types.boolean, false),

        /**
         * #property
         * what a plain mouse wheel does without ctrl held: `false` scrolls,
         * and an axis, `both`, `horizontal` or `vertical`, zooms the cell
         * dimensions it names, which ctrl+wheel then zooms too
         */
        scrollZoom: stripDefault(
          types.union(
            types.literal(false),
            types.enumeration('ScrollZoomAxis', [...scrollZoomAxes]),
          ),
          false,
        ),

        /**
         * #property
         * height of the div containing the view, px
         */
        height: stripDefault(types.number, defaultHeight),

        /**
         * #property
         * height of each row, px
         */
        rowHeight: stripDefault(
          types.number,
          defaults.rowHeight ?? defaultRowHeight,
        ),

        /**
         * #property
         * scroll position, Y-offset, px
         */
        scrollY: stripDefault(types.number, defaultScrollY),

        /**
         * #property
         * scroll position, X-offset, px
         */
        scrollX: stripDefault(types.number, defaultScrollX),

        /**
         * #property
         * width of columns, px
         */
        colWidth: stripDefault(
          types.number,
          defaults.colWidth ?? defaultColWidth,
        ),

        /**
         * #property
         * filehandle object for the tree
         */
        treeFilehandle: types.maybe(FileLocation),

        /**
         * #property
         * filehandle object for the MSA (which could contain a tree e.g. with
         * stockholm files)
         */
        msaFilehandle: types.maybe(FileLocation),

        /**
         * #property
         * filehandle object for tree metadata
         */
        treeMetadataFilehandle: types.maybe(FileLocation),

        /**
         * #property
         * filehandle object for a GFF file of overlay annotations
         */
        gffFilehandle: types.maybe(FileLocation),

        /**
         * #property
         */
        currentAlignment: stripDefault(types.number, defaultCurrentAlignment),

        /**
         * #property
         * array of tree parent nodes that are 'collapsed' (all children are
         * hidden)
         */
        collapsed: stripDefault(types.array(types.string), []),

        /**
         * #property
         * tree nodes whose children draw in reverse order, which is ggtree's
         * `rotate`: the same tree, with the clades on either side of the node
         * swapped
         */
        rotated: stripDefault(types.array(types.string), []),

        /**
         * #property
         * focus on particular subtree
         */
        showOnly: types.maybe(types.string),
        /**
         * #property
         * whether the clades' `collapse`, `focus` and `rotate` ops have
         * seeded `collapsed`, `showOnly` and `rotated`, so a restored snapshot
         * keeps what the reader changed after the seeding
         */
        cladesSeeded: stripDefault(types.boolean, false),
        /**
         * #property
         * the user's choices per track, keyed by track id: `show`, and
         * `height` in px for a track a divider resizes.
         * A track's own default answers for a member left out
         * (`defaultHiddenTracks` or the host's `defaults.tracks` for `show`,
         * `defaultTrackHeights` for `height`), and an entry holding neither
         * is dropped, so an untouched viewer adds nothing to the shared URL.
         */
        tracks: stripDefault(types.map(TrackStateModel), {}),
        /**
         * #property
         * tracks supplied as data: per-column values drawn as bars, or a
         * per-column string drawn as a text track. See docs/layers.md
         */
        columnTracks: stripDefault(
          types.array(lifted<ColumnTrackSpec>(liftColumnTrack)),
          [],
        ),

        /**
         * #property
         * row-to-structure residue correspondence, computed outside the viewer
         * (e.g. from SIFTS). Matching by sequence equality places a tagged
         * construct, a truncation or a subsequence row on the wrong residue.
         * See docs/layers.md
         */
        residueMappings: stripDefault(
          types.array(types.frozen<ResidueMapping>()),
          [],
        ),

        /**
         * #property
         * the coordinate system each row's residues are numbered in,
         * `{row, start, name?}`: residue 1 of `row` is position `start` of the
         * sequence `name`. The position ruler numbers the `relativeTo` row's,
         * and the tooltips and the Go to box read every row's. Layer positions
         * stay residues of the row. See docs/layers.md
         */
        rowCoordinates: stripDefault(
          types.array(types.frozen<RowCoordinates>()),
          [],
        ),

        /**
         * #property
         * data from the loaded tree/msa/treeMetadata, generally loaded by
         * autorun
         */
        data: types.optional(DataModelF(maxInlineSnapshotBytes), {}),

        /**
         * #property
         * the user's departures from each annotation accession's default,
         * keyed by accession with the value meaning "off". An untouched
         * accession is absent and takes its
         * default, so the shared URL grows only with the user's filters
         */
        turnedOffFeatures: stripDefault(types.map(types.boolean), {}),
        /**
         * #property
         */
        relativeTo: types.maybe(types.string),
        /**
         * #property
         * in a column where the `relativeTo` row has a gap, draw a residue
         * matching the column's consensus as a dot on a tinted cell, so an
         * insertion most rows share reads as one band and the residues that
         * differ inside it keep their color
         */
        consensusInGaps: stripDefault(
          types.boolean,
          defaults.consensusInGaps ?? false,
        ),
        /**
         * #property
         * hiding gappy columns keeps every column the `relativeTo` row has a
         * residue in, so only columns the reference lacks, such as rare
         * insertions, are hidden
         */
        keepReferenceColumns: stripDefault(
          types.boolean,
          defaults.keepReferenceColumns ?? false,
        ),
        /**
         * #property
         * draw each `-` gap as a thin line through the middle of its row, the
         * way a genome browser draws a deletion in a read; a `.` cell is left
         * as it is
         */
        gapsAsLines: stripDefault(types.boolean, defaults.gapsAsLines ?? false),
        /**
         * #property
         * labeled highlights in 1-based inclusive coordinates: a column span
         * `{start, end}`, a residue span `{row, start, end}` of a named row,
         * or a row set `{rows}`, each with an optional `label` and `color`.
         * A span's `mark` is `band` (the default) or `bracket`, a labeled
         * bracket in the strip above the alignment. Persists in the snapshot
         * and the URL.
         */
        highlights: stripDefault(types.array(types.frozen<Highlight>()), []),
        /**
         * #property
         * features on the rows as data, `{row, start, end, name, ...}` in
         * residues of each row, drawn with the GFF's annotations. Persists in
         * the snapshot and the URL.
         */
        features: stripDefault(types.array(types.frozen<Feature>()), []),
        /**
         * #property
         * the block the reader selected: `{start, end}` columns of the file,
         * 1-based inclusive like a column highlight, and `rows` by name, every
         * row where absent. Undefined until something is selected, so a view
         * without one adds nothing to the shared URL.
         */
        selection: types.frozen<MsaSelection | undefined>(),
        /**
         * #property
         * where the view opens, in `highlights` coordinates: `{row, start,
         * end}` zooms onto residues of that row and scrolls the row to the
         * middle, `{start, end}` zooms onto alignment columns. Applied once the
         * alignment and any tree file have loaded, then cleared, so a reloaded
         * session keeps the reader's own scroll.
         */
        region: types.frozen<Region | undefined>(),
        /**
         * #property
         * clades of the tree with a mark drawn over them or an op applied to
         * their node. `mrca` names tips
         * whose common ancestor is the clade, or `range` its first and last
         * tip in display order, and `tips` is the leaf count the producer
         * measured. `mark` is `band` or `bracket`, and `op` is `collapse`,
         * `focus` or `rotate`. See docs/layers.md
         */
        clades: stripDefault(types.array(lifted<Clade>(liftClade)), []),
        /**
         * #property
         * the tip labels: `encoding.color` paints each label from a
         * `rowData` field through a color object, or in one color as
         * `{value}`, and `encoding.text: {field}` names the `rowData` field
         * each label draws in place of `genome`. See docs/layers.md
         */
        labels: lifted<Labels | undefined>(liftPart),
        /**
         * #property
         * the tree's edges: `encoding.color` paints an edge whose tips all
         * share one value of a `rowData` field. See docs/layers.md
         */
        branches: lifted<Branches | undefined>(liftPart),
        /**
         * #property
         * the tree's internal nodes: `show` draws the bubble on each node,
         * true by default, `labels.show` the label the Newick file gives it,
         * false by default, and `encoding.color` fills the bubble from the
         * node's `support` field. The nodes stay clickable either way. See
         * docs/layers.md
         */
        nodes: lifted<Nodes | undefined>(liftPart),
        /**
         * #property
         * what every feature mark, features panel and features track reads
         * where it names none: `color`, a field of the feature table through
         * a color object or one color as `{value}`, and `text: {field}`, the
         * field drawn inside each span. See docs/layers.md
         */
        encoding: lifted<FeatureEncodingSpec | undefined>(liftFeatureEncoding),
        /**
         * #property
         * the `{field, value}` pairs the reader turned off by clicking a
         * legend row, as jbrowse-components' ADR-246 names them. A hide
         * applies wherever an ordinal or identity scale reads its field: the
         * row marks that value colors draw unpainted, and the features
         * carrying it leave the overlay, the row panels and the tracks. It
         * waits, unapplied, while no such scale reads the field. The accession
         * key's rows toggle `turnedOffFeatures` instead, which the filter
         * dialog writes. See docs/layers.md
         */
        hiddenCategories: stripDefault(
          types.array(types.frozen<HiddenCategory>()),
          [],
        ),
        /**
         * #property
         * panels drawn between the tree and the alignment:
         * `{mark: "rect", encoding: {color}, width?, name?}` fills one cell
         * per row from a `rowData` field,
         * `{mark: "features", coordinates, filter?, encoding?, transform?,
         * width?, name?}` draws the spans the GFF carries that pass every `filter`
         * test, `{mark: "bar" | "point",
         * encoding: {x: {field, scale?}, color?}}` draws a numeric field along
         * an axis, and `{mark: "text", encoding: {text: {field}, color?}}`
         * prints a field. See docs/layers.md
         */
        rowPanels: stripDefault(
          types.array(lifted<RowPanelSpec>(liftRowPanel)),
          [],
        ),
        /**
         * #property
         * the row axis: `filter` keeps the rows passing every field
         * predicate over `rowData` (`equal`, `lt`, `lte`, `gt`, `gte`,
         * `range`, `oneOf`, `valid`); `sort` lists row names, which lead in
         * that order, and `{field, order}` keys, which order the rest where
         * no tree does; and `tree: {order, root}` sets the order each node's
         * children draw in (`branchLength` by default, `input`, `ladderize`
         * or `ladderizeReverse`) and reroots the tree at the `midpoint` or
         * on the branch above an `{outgroup}`. Under a tree the named rows
         * rotate each clade towards them. See docs/layers.md
         */
        rows: lifted<Rows | undefined>(liftRows),
        /**
         * #property
         * bands of rows under a label per value of a `rowData` field,
         * `{field, sort?}`, where `sort` lists the values whose bands lead.
         * A field name is shorthand for `{field}`. See docs/layers.md
         */
        facet: types.frozen<RowFacet | undefined>(),
        /**
         * #property
         * the feature marks the alignment panel draws over its cells, in
         * drawing order: `{mark: "features", filter?, encoding?, height?,
         * position?}` draws the spans of the features passing every
         * `filter`, over the row or, under `position: "pile"`, in sub-rows.
         * Unset draws one mark over every feature, and `[]` draws none. See
         * docs/layers.md
         */
        marks: lifted<AlignmentMarkSpec[] | undefined>(liftMarks),
        /**
         * #property
         * the top-level keys the loaded snapshot wrote and notes on a
         * retired key written beside its 13.0 spelling, set as the model reads a
         * snapshot and left out of the one it writes, so `dataWarnings` can
         * name a key no property reads
         */
        snapshotInput: types.frozen<SnapshotInput | undefined>(),
      }),
    )
    .volatile(() => ({
      /**
       * #volatile
       * the text style, seeded from `defaults.text`; never in a snapshot
       */
      text: defaults.text,
      /**
       * #volatile
       * the count of webfont loads finished while `text` names a family, which
       * `fontFace` reads so the measures and canvases run again
       */
      fontLoads: 0,
      /**
       * #volatile
       * whether each track's name and buttons show beside it; a figure
       * leaves them out
       */
      trackLabelsShown: true,
      /**
       * #volatile
       */
      headerHeight: 0,
      /**
       * #volatile
       * the trimmed file columns a drag holds still, see `setHeldTrimSpan`
       */
      heldTrimSpan: undefined as { start: number; end: number } | undefined,
      /**
       * #volatile
       * the height a host that fills its container measures, px. While set it
       * replaces `height`, stays out of the snapshot, and hides the drag handle
       */
      availableHeight: undefined as number | undefined,
      /**
       * #volatile
       * whether the settings panel is open, see `settingsDocked`
       */
      settingsOpen: false,
      /**
       * #volatile
       * the log scale a wheel zoom has gathered against the detent at the
       * default column width and row height, per axis
       */
      zoomHeld: { col: 0, row: 0 },
      /**
       * #volatile
       * leaves the toolbar out, for a host drawing its own controls. Kept out
       * of the snapshot so a link opened in the full app shows the toolbar.
       */
      hideHeader: false,
      /**
       * #volatile
       * shows the import form while the view has no data. MSAViewer turns it
       * off, since its host supplies the data and the form is the demo app's
       */
      importForm: true,
      /**
       * #volatile
       */
      status: undefined as { msg: string; onCancel?: () => void } | undefined,
      /**
       * #volatile
       * canvas scale factor, from the device pixel ratio
       */
      highResScaleFactor:
        typeof window === 'undefined' ? 1 : window.devicePixelRatio,

      /**
       * #volatile
       * the cell size and block grid the alignment last drew at, held from a
       * wheel-zoom frame until the gesture settles. MSACanvas stretches those
       * blocks to the current cell size with one CSS transform
       */
      zoomSnapshot: undefined as ZoomSnapshot | undefined,
      /**
       * #volatile
       */
      loadingMSA: false,
      /**
       * #volatile
       */
      loadingTree: false,
      /**
       * #volatile
       */
      volatileWidth: undefined as number | undefined,
      /**
       * #volatile
       * thickness of the dividers, between the tree and the alignment and under
       * the view, px
       */
      resizeHandleWidth,

      /**
       * #volatile
       * size of blocks of content to be drawn, px
       */
      blockSize: 500,

      /**
       * #volatile
       * the currently mouse-hovered row
       */
      mouseRow: undefined as number | undefined,

      /**
       * #volatile
       * the currently mouse-hovered column
       */
      mouseCol: undefined as number | undefined,
      /**
       * #volatile
       * `key` of the highlight whose bracket the pointer is over
       */
      hoveredHighlight: undefined as string | undefined,

      /**
       * #volatile
       * id of the clicked row's leaf, which a sort or a collapse leaves alone
       */
      clickedRowId: undefined as string | undefined,

      /**
       * #volatile
       * the clicked column of the file, 0-based, which hiding columns leaves
       * alone
       */
      clickedGlobalCol: undefined as number | undefined,

      /**
       * #volatile
       * the currently hovered tree node ID and its descendant leaf names
       */
      hoveredTreeNode: undefined as
        | { nodeId: string; descendantNames: string[] }
        | undefined,

      /**
       * #volatile
       * array of column indices to highlight
       */
      highlightedColumns: undefined as number[] | undefined,

      /**
       * #volatile
       * transient highlights keyed by owner, so a structure viewer's hover and
       * a genome view's hover each clear only their own. Not persisted.
       */
      transientHighlights: {} as Record<string, Highlight[]>,

      /**
       * #volatile
       */
      minimapHeight: 32,

      /**
       * #volatile
       */
      marginLeft: 20,

      /**
       * #volatile
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      error: undefined as unknown,

      /**
       * #volatile
       * non-fatal load problems: an optional layer that failed to load, an
       * overlay that failed to parse. `error` replaces the view and is for the
       * alignment itself. `warnings` adds the ones derived from the data
       */
      loadWarnings: [] as string[],

      /**
       * #volatile
       * derived warnings the user dismissed, which stay hidden while the data
       * behind them holds
       */
      dismissedWarnings: [] as string[],

      /**
       * #volatile
       * bumped by reset(). The error boundary above the view uses it as its key,
       * since the boundary keeps its caught error until remounted
       */
      resetCount: 0,

      /**
       * #volatile
       * set by a host that restores the loaded documents itself, such as a
       * jbrowse session or a page that refetches them. `unshareableData` then
       * reports nothing
       */
      hostCarriesData: false,

      /**
       * #volatile
       * overlay annotations drawn on the alignment. InterProScan JSON, GFF and
       * user uploads all convert to this flat list
       */
      annotations: [] as Annotation[],
    }))
    .actions(self => ({
      /**
       * #action
       */
      countFontLoad() {
        self.fontLoads += 1
      },
      /**
       * #action
       * draw the alignment with positions numbered relative to the given row's
       * sequence (its node id), instead of in raw MSA-column coordinates
       */
      drawRelativeTo(id: string | undefined) {
        self.relativeTo = id
      },
      /**
       * #action
       */
      setConsensusInGaps(arg: boolean) {
        self.consensusInGaps = arg
      },
      /**
       * #action
       */
      setKeepReferenceColumns(arg: boolean) {
        self.keepReferenceColumns = arg
      },
      /**
       * #action
       */
      setGapsAsLines(arg: boolean) {
        self.gapsAsLines = arg
      },
      /**
       * #action
       * hide columns that are entirely (or mostly, see allowedGappyness) gaps
       */
      setHideGaps(arg: boolean) {
        self.hideGaps = arg
      },
      /**
       * #action
       */
      setTrimToSelection(arg: boolean) {
        self.trimToSelection = arg
      },
      /**
       * #action
       */
      setAllowedGappyness(arg: number) {
        self.allowedGappyness = arg
      },
      /**
       * #action
       */
      setLoadingMSA(arg: boolean) {
        self.loadingMSA = arg
      },
      /**
       * #action
       */
      setLoadingTree(arg: boolean) {
        self.loadingTree = arg
      },
      /**
       * #action
       */
      setWidth(arg: number) {
        self.volatileWidth = arg
      },
      /**
       * #action
       */
      setSettingsOpen(arg: boolean) {
        self.settingsOpen = arg
      },
      /**
       * #action
       * update the canvas scale factor when the device pixel ratio changes
       * (moving between monitors, browser zoom)
       */
      setHighResScaleFactor(arg: number) {
        self.highResScaleFactor = arg
      },
      /**
       * #action
       * set the height of the view in px
       */
      setHeight(height: number) {
        self.height = height
      },

      /**
       * #action
       */
      setAvailableHeight(height?: number) {
        self.availableHeight = height
      },

      /**
       * #action
       * set error state
       */
      setError(error?: unknown) {
        self.error = error
      },

      /**
       * #action
       * record a non-fatal load problem: a layer that failed to load, a file
       * that failed to parse. A message already on the list is not added again
       */
      addWarning(warning: string) {
        if (!self.loadWarnings.includes(warning)) {
          self.loadWarnings = [...self.loadWarnings, warning]
        }
      },

      /**
       * #action
       * declare that this host restores the loaded documents itself, which
       * keeps `unshareableData` empty. See `hostCarriesData`
       */
      setHostCarriesData(arg: boolean) {
        self.hostCarriesData = arg
      },

      /**
       * #action
       * set mouse position (row, column) in the MSA
       *
       * Public API: a host calls this (and reads `mouseCol`) to sync hover with
       * its own view, such as a genome view or 3D structure. Keep the name and
       * signature stable.
       */
      setMousePos(col?: number, row?: number) {
        self.mouseCol = col
        self.mouseRow = row
      },
      /**
       * #action
       */
      setHoveredHighlight(key?: string) {
        self.hoveredHighlight = key
      },

      /**
       * #action
       * set highlighted columns
       *
       * Public API: jbrowse-plugin-msaview calls this from its
       * afterCreateAutoruns.
       */
      setHighlightedColumns(columns?: number[]) {
        self.highlightedColumns = columns
      },
      /**
       * #action
       */
      setRegion(region?: Region) {
        self.region = region
      },
      /**
       * #action
       */
      setHighlights(highlights: Highlight[]) {
        self.highlights.replace(highlights)
        self.hoveredHighlight = undefined
      },
      /**
       * #action
       */
      setFeatures(features: Feature[]) {
        self.features.replace(features)
      },
      /**
       * #action
       * select a block, in `selection` coordinates. `start` and `end` may come
       * in either order.
       */
      setSelection(selection?: MsaSelection) {
        const next = selection && {
          start: Math.min(selection.start, selection.end),
          end: Math.max(selection.start, selection.end),
          ...(selection.rows ? { rows: selection.rows } : {}),
        }
        if (!compareStructural(next, self.selection)) {
          self.selection = next
        }
        if (!next) {
          self.trimToSelection = false
        }
      },
      /**
       * #action
       * clear the selection, and the trim to it
       */
      clearSelection() {
        this.setSelection(undefined)
      },
      /**
       * #action
       * keep the trimmed columns where they are while a drag reselects inside
       * them, so the cells under the pointer stay put; undefined lets the trim
       * follow the selection again
       */
      setHeldTrimSpan(span?: { start: number; end: number }) {
        self.heldTrimSpan = span
      },

      /**
       * #action
       * replace the clades the viewer marks (see docs/layers.md)
       */
      setClades(clades: Clade[]) {
        self.clades.replace(clades)
        self.cladesSeeded = false
      },
      /**
       * #action
       * show `highlights` for `owner`, replacing that owner's previous ones and
       * leaving other owners' in place
       */
      applyHighlight(owner: string, highlights: Highlight[]) {
        self.transientHighlights = {
          ...self.transientHighlights,
          [owner]: highlights,
        }
      },
      /**
       * #action
       * remove `owner`'s highlights, leaving other owners' in place
       */
      clearHighlight(owner: string) {
        if (owner in self.transientHighlights) {
          const { [owner]: _dropped, ...rest } = self.transientHighlights
          self.transientHighlights = rest
        }
      },
      /**
       * #action
       * toggle the annotation overlay on the alignment
       */
      setShowDomains(arg: boolean) {
        self.showDomains = arg
      },
      /**
       * #action
       * hand the cells to the residues, to the feature marks, or to neither,
       * which moves the cells' color object to the letters: `marks` leaves
       * `residues.encoding` out, and `residues` writes `encoding.fill`
       */
      setCellsFilledBy(by: CellsFilledBy) {
        self.setResidues(residuesFilledBy(self.residues, by, defaults.residues))
      },
      /**
       * #action
       * set the scale of the channel the cells take, or of the letters' where
       * `residues.encoding` writes `color` alone. Each channel keeps its
       * `field`, so under a `fill` reading `feature` the feature marks keep
       * the cells while one draws a feature, and the scale shows in the logo,
       * the reference row and the structure paint. A scheme picked in the
       * color menu also calls `setCellsFilledBy('residues')` while the marks
       * hold the cells
       */
      setResidueScale(scale: ResidueScale) {
        self.setResidues(
          residuesWithScale(self.residues, scale, defaults.residues),
        )
      },
      /**
       * #action
       * expand or collapse the key that floats over the alignment,
       * `legend.show`
       */
      setLegendShown(show: boolean) {
        self.legend = show === defaultLegendShown ? undefined : { show }
      },
      /**
       * #action
       * set row height (px)
       */
      setRowHeight(n: number) {
        self.rowHeight = n
        self.zoomHeld = { ...self.zoomHeld, row: 0 }
      },

      /**
       * #action
       * set col width (px)
       */
      setColWidth(n: number) {
        self.colWidth = n
        self.zoomHeld = { ...self.zoomHeld, col: 0 }
      },

      /**
       * #action
       * switch to another alignment of a multi-alignment file (Stockholm).
       * Clears the collapsed and rotated node ids, the subtree in focus, the
       * reference row, the selection and the trim to it, the hovered and the
       * clicked cell and the scroll position, which all refer to the previous
       * alignment
       */
      setCurrentAlignment(n: number) {
        if (n === self.currentAlignment) {
          return
        }
        transaction(() => {
          self.currentAlignment = n
          this.clearNodeState()
          this.drawRelativeTo(undefined)
          this.clearSelection()
          this.setMousePos()
          self.clickedGlobalCol = undefined
          self.clickedRowId = undefined
          self.scrollX = 0
          self.scrollY = 0
        })
      },

      /**
       * #action
       * collapse or un-collapse the subtree rooted at the given tree node id. A
       * tip's id hides its row, which `showHiddenRows` brings back
       */
      toggleCollapsed(node: string) {
        if (self.collapsed.includes(node)) {
          self.collapsed.remove(node)
        } else {
          self.collapsed.push(node)
        }
      },

      /**
       * #action
       * reverse the order of the given node's children, or restore it
       */
      toggleRotated(node: string) {
        if (self.rotated.includes(node)) {
          self.rotated.remove(node)
        } else {
          self.rotated.push(node)
        }
      },

      /**
       * #action
       */
      clearRotated() {
        self.rotated.clear()
      },

      /**
       * #action
       * forget `collapsed`, `rotated` and `showOnly`, whose path-derived node
       * ids name other nodes once the tree changes shape, and let the clade
       * marks seed them again
       */
      clearNodeState() {
        self.collapsed.clear()
        self.rotated.clear()
        self.showOnly = undefined
        self.cladesSeeded = false
      },

      /**
       * #action
       * reroot the tree as `rows.tree.root` spells it, which clears the node
       * state (`clearNodeState`)
       */
      setTreeRoot(root?: TreeRoot) {
        if (!compareStructural(readRows(self.rows).tree?.root, root)) {
          transaction(() => {
            self.rows = withRowTree(readRows(self.rows), { root })
            this.clearNodeState()
          })
        }
      },

      /**
       * #action
       * set the order each node's children draw in, `rows.tree.order`
       */
      setTreeOrder(order: TreeOrder) {
        self.rows = withRowTree(readRows(self.rows), {
          order: order === defaultTreeOrder ? undefined : order,
        })
      },

      /**
       * #action
       * set `rows.sort`, the row names that lead and the `{field, order}`
       * keys, keeping `rows.filter`, `rows.color` and `rows.tree`; undefined
       * leaves the sort out
       */
      setRowSort(sort?: RowSort[]) {
        self.rows = withRowSort(readRows(self.rows), sort)
      },

      /**
       * #action
       * replace the row axis's filter, sort and tree, clearing the node state
       * (`clearNodeState`) where the root changes
       */
      setRows(rows?: Rows) {
        transaction(() => {
          const rerooted = !compareStructural(
            readRows(self.rows).tree?.root,
            readRows(rows).tree?.root,
          )
          self.rows = rows
          if (rerooted) {
            this.clearNodeState()
          }
        })
      },

      /**
       * #action
       * show only the subtree rooted at the given node id (pass undefined to
       * show the whole tree again)
       */
      setShowOnly(node?: string) {
        self.showOnly = node
      },

      /**
       * #action
       * set the alignment/tree/metadata/domain data directly from strings,
       * bypassing the filehandle loaders
       */
      setData(data: {
        msa?: string
        tree?: string
        treeMetadata?: string
        gff?: string
      }) {
        self.data = cast(data)
      },

      /**
       * #action
       */
      setMSAFilehandle(msaFilehandle?: FileLocationType) {
        self.msaFilehandle = cast(msaFilehandle)
      },

      /**
       * #action
       */
      setTreeFilehandle(treeFilehandle?: FileLocationType) {
        self.treeFilehandle = cast(treeFilehandle)
      },

      /**
       * #action
       */
      setTreeMetadataFilehandle(treeMetadataFilehandle?: FileLocationType) {
        self.treeMetadataFilehandle = cast(treeMetadataFilehandle)
      },

      /**
       * #action
       */
      setGFFFilehandle(gffFilehandle?: FileLocationType) {
        self.gffFilehandle = cast(gffFilehandle)
      },

      /**
       * #action
       * replace the alignment text and drop its filehandle, so the snapshot
       * carries the new text
       */
      setMSA(result: string) {
        self.msaFilehandle = undefined
        self.data.setMSA(result)
      },

      /**
       * #action
       * replace the tree text and drop its filehandle, as setMSA does
       */
      setTree(result: string) {
        self.treeFilehandle = undefined
        self.data.setTree(result)
      },

      /**
       * #action
       * replace the row table's JSON text and drop its filehandle, as setMSA
       * does
       */
      setTreeMetadata(result: string) {
        self.treeMetadataFilehandle = undefined
        self.data.setTreeMetadata(result)
      },

      /**
       * #action
       * store the GFF text in the snapshot like the alignment and tree. The
       * parsed annotations are volatile and a blob filehandle is cleared once
       * read, so the text is the only persisted copy. An autorun parses it
       * into annotations, and clears the ones it drew when the text goes.
       * New text drops the filehandle, as setMSA does
       */
      setGFF(result?: string) {
        if (result !== undefined) {
          self.gffFilehandle = undefined
        }
        self.data.setGFF(result)
      },
    }))

    .views(self => ({
      /**
       * #getter
       * the family `text` names, which the view root's DOM text takes, or
       * undefined to inherit the page's
       */
      get fontFamily() {
        return self.text?.family
      },
      /**
       * #getter
       * the family the canvases and the measures use, sans-serif where `text`
       * names none, and `fontLoads`, so a reader runs again once a webfont
       * arrives
       */
      get fontFace() {
        return {
          family: self.text?.family ?? 'sans-serif',
          loads: self.fontLoads,
        }
      },
      /**
       * #method
       * the size a role takes under `text`, or `legacy` where no size is set
       */
      textSize(role: TextRole, legacy: number) {
        const size = self.text?.size
        return size === undefined ? legacy : size * TEXT_RATIOS[role]
      },
      /**
       * #method
       * the width of `text` at `fontSize` in `fontFace`
       */
      measureText(text: string, fontSize: number) {
        return measureTextCanvas(text, fontSize, this.fontFace.family)
      },
      /**
       * #getter
       * whether the residue letters draw where they fit,
       * `residues.letters.show`, true where it is unset
       */
      get lettersShown() {
        return booleanOr(self.residues.letters?.show, true)
      },
      /**
       * #getter
       * whether the key over the alignment is expanded, `legend.show`, true
       * where it is unset
       */
      get legendShown() {
        return booleanOr(self.legend?.show, defaultLegendShown)
      },
      /**
       * #getter
       * whether the tip labels draw, `labels.show`, true where it is unset
       */
      get labelsShown() {
        return booleanOr(self.labels?.show, defaultLabelsShown)
      },
      /**
       * #getter
       * the side the tip labels align to, `labels.align`, else the host's
       * default, else `left`
       */
      get labelsAlign(): LabelAlign {
        return sideOr(self.labels?.align, hostLabelsAlign)
      },
      /**
       * #getter
       * whether the tree's edges draw, `branches.show`, true where it is
       * unset; false leaves a labels-only gutter
       */
      get branchesShown() {
        return booleanOr(self.branches?.show, defaultBranchesShown)
      },
      /**
       * #getter
       * whether the edges are laid out by their branch lengths,
       * `branches.lengths`, true where it is unset; false draws a cladogram
       */
      get branchLengths() {
        return booleanOr(self.branches?.lengths, defaultBranchLengths)
      },
      /**
       * #getter
       * `rows` with each member in the shape the viewer reads, a member of
       * another shape left out
       */
      get rowAxis() {
        return readRows(self.rows)
      },
    }))
    .views(self => ({
      /**
       * #getter
       * the order each node's children draw in, `rows.tree.order` or
       * `branchLength` where it is unset
       */
      get treeOrder(): TreeOrder {
        return self.rowAxis.tree?.order ?? defaultTreeOrder
      },
      /**
       * #getter
       * where the tree is rooted, `rows.tree.root`: undefined keeps the
       * file's root
       */
      get treeRoot() {
        return self.rowAxis.tree?.root
      },
      /**
       * #getter
       * `rows.color`, read apart from the rest of `rows`, so a change of the
       * filter, the sort or the tree leaves what reads the color as it is
       */
      get rowColor() {
        return self.rowAxis.color
      },
      /**
       * #getter
       * whether the bubble on each internal node draws, `nodes.show`, true
       * where it is unset
       */
      get nodesShown() {
        return booleanOr(self.nodes?.show, defaultNodesShown)
      },
      /**
       * #getter
       * whether the label the Newick file gives each internal node draws,
       * `nodes.labels.show`, false where it is unset
       */
      get nodeLabelsShown() {
        return booleanOr(self.nodes?.labels?.show, defaultNodeLabelsShown)
      },
      /**
       * #getter
       * the `rowPanels` records whose `mark` a row panel draws, each with its
       * place in the list; a record of another mark draws nothing, and
       * `dataWarnings` names it
       */
      get drawnRowPanels() {
        return self.rowPanels.flatMap((panel, index) =>
          drawsRowPanel(panel) ? [{ panel, index }] : [],
        )
      },
    }))
    .views(self => ({
      /**
       * #getter
       * the marks the alignment panel draws: one over every feature while
       * `marks` is unset, else each `features` record with the height and
       * filters `markProblems` refuses left out
       */
      get alignmentMarks(): AlignmentMark[] {
        return alignmentMarks(
          Array.isArray(self.marks) ? self.marks : undefined,
        )
      },

      /**
       * #getter
       * why a `marks` record draws other than it says: a `mark` the
       * alignment panel does not draw, a `height` of no pixels or a `band`
       * outside (0, 1], a filter that does not read, or a filter member that
       * is not a test. The mark draws with the height or filter left out, a
       * filter applying its tests without a member that is not one, and a
       * record of another mark draws nothing.
       */
      get markProblems() {
        return markProblems(self.marks)
      },

      /**
       * #getter
       * every record that reads a field through a color object: the
       * `labels`, `rows`, `branches` and `nodes` colors and the top-level
       * `encoding.color`, each rect panel's `color`, each features panel's,
       * features track's or alignment mark's `color` naming a field, each
       * bar, point or text panel's `color`, and each other column track's
       * `encoding.color` reading the track's own values, with where it sits
       * in the snapshot and the table its field is read from. A features
       * track naming no color reads its spans through the top-level
       * `encoding.color`, under that record.
       */
      get colorRecords(): ColorRecord[] {
        const parts = [
          ['labels.encoding.color', self.labels?.encoding?.color, 'rows'],
          ['rows.color', self.rowColor, 'rows'],
          ['branches.encoding.color', self.branches?.encoding?.color, 'rows'],
          ['nodes.encoding.color', self.nodes?.encoding?.color, 'nodes'],
          ['encoding.color', self.encoding?.color, 'features'],
        ] as const
        return [
          ...parts.flatMap(([record, color, table]): ColorRecord[] => {
            const channel = fieldChannel(color)
            return channel ? [{ record, channel, table }] : []
          }),
          ...self.drawnRowPanels.flatMap(
            ({ panel, index: i }): ColorRecord[] => {
              const record = `rowPanels[${i}].encoding.color`
              const fill =
                panel.mark === 'features'
                  ? fieldChannel(panel.encoding?.color)
                  : undefined
              const filter =
                panel.mark === 'features'
                  ? readFilters(panel.filter)
                  : undefined
              return panel.mark === 'rect'
                ? [{ record, channel: panel.encoding.color, table: 'rows' }]
                : panel.mark === 'features'
                  ? fill
                    ? [
                        {
                          record,
                          channel: fill,
                          table: 'features',
                          ...(filter ? { filter } : {}),
                        },
                      ]
                    : []
                  : panel.encoding.color
                    ? [{ record, channel: panel.encoding.color, table: 'rows' }]
                    : []
            },
          ),
          ...self.columnTracks.flatMap((track, i): ColorRecord[] => {
            const written = track.encoding?.color
            const fill = fieldChannel(written ?? self.encoding?.color)
            const color = trackColorChannel(track)
            return track.mark === 'features'
              ? fill
                ? [
                    {
                      record: written
                        ? `columnTracks[${i}].encoding.color`
                        : 'encoding.color',
                      channel: fill,
                      table: 'features',
                      annotations: trackAnnotations(track),
                    },
                  ]
                : []
              : color
                ? [
                    {
                      record: `columnTracks[${i}].encoding.color`,
                      channel: color,
                      table: 'columns',
                      values: trackColorValues(
                        track,
                        scaleKind(color.scale) === 'identity',
                      ),
                    },
                  ]
                : []
          }),
          ...this.alignmentMarks.flatMap((mark): ColorRecord[] => {
            const fill = fieldChannel(mark.encoding?.color)
            return fill
              ? [
                  {
                    record: `marks[${mark.index}].encoding.color`,
                    channel: fill,
                    table: 'features',
                    ...(mark.filter ? { filter: mark.filter } : {}),
                  },
                ]
              : []
          }),
        ]
      },

      /**
       * #getter
       * the values `hiddenCategories` hides, by table and field, for the
       * fields an ordinal or identity scale in that table reads
       */
      get activeHiddenCategories() {
        return activeHiddenValues(this.colorRecords, self.hiddenCategories)
      },

      /**
       * #method
       * whether a feature carries a value the reader hid
       */
      annotationHidden(annotation: Annotation) {
        return featureHidden(
          annotation,
          this.activeHiddenCategories.get('features'),
        )
      },

      /**
       * #getter
       * whether the host restores the loaded documents outside the snapshot.
       * When true, `unshareableData` is empty.
       *
       * A simple host sets `hostCarriesData`. A host where this depends on how
       * the view was opened overrides the getter in its own composed model's
       * `.views` block; jbrowse-plugin-msaview's indexed-location views refetch
       * from a URL the session holds, while its data-store views do not.
       * `unshareableData` reads it off `self`, so an override takes effect.
       */
      get hostRestoresData() {
        return self.hostCarriesData
      },
      get viewInitialized() {
        return self.volatileWidth !== undefined
      },
      /**
       * #getter
       * whether the open settings panel sits beside the alignment, taking
       * `settingsPanelWidth` out of the width the view lays out in. In a
       * narrower view it covers the alignment's right side
       */
      get settingsDocked() {
        return (
          self.settingsOpen &&
          (self.volatileWidth ?? 0) >= settingsPanelWidth + minDockedViewWidth
        )
      },
      /**
       * #getter
       */
      get width() {
        if (self.volatileWidth === undefined) {
          throw new Error('not initialized')
        }
        return (
          self.volatileWidth - (this.settingsDocked ? settingsPanelWidth : 0)
        )
      },
    }))
    .views(self => ({
      /**
       * #getter
       * each channel of `residues` in effect, `fill` and `color`, undefined
       * where it draws none: its `field`, the `scheme` name, the `letters`
       * table its `domain` and `range` give, and `dynamic`, the scheme name
       * where it colors a cell from its column's statistics. A channel naming
       * no scheme takes the host's default one
       */
      get resolvedResidues() {
        return resolveResidues(self.residues, defaults.residues)
      },

      /**
       * #getter
       * the color per residue letter of each residue channel: the `domain`
       * and `range` where it lists letters, else the table its `scheme`
       * names
       */
      get residueTables() {
        const { fill, color } = this.resolvedResidues
        return {
          fill: fill && letterTable(fill),
          color: color && letterTable(color),
        }
      },

      /**
       * #getter
       * the color per residue letter of the channel the cells take, else of
       * the letters', which the sequence logo and the reference row draw
       */
      get colorScheme() {
        return this.residueTables[this.residueChannel] ?? {}
      },

      /**
       * #getter
       * the residue channel a host painting another view with the
       * alignment's colors reads: `fill` while it is written or implied,
       * else `color`
       */
      get residueChannel(): ResidueChannelName {
        return this.resolvedResidues.fill || !this.resolvedResidues.color
          ? 'fill'
          : 'color'
      },

      /**
       * #getter
       */
      get header() {
        return this.MSA?.getHeader() ?? {}
      },

      /**
       * #getter
       */
      get alignmentNames() {
        return this.MSA?.alignmentNames ?? []
      },
      /**
       * #getter
       */
      get noTree() {
        return !!this.tree.noTree
      },
      get noDomains() {
        return this.allAnnotations.length === 0
      },

      /**
       * #getter
       * loaded documents left out of the snapshot, largest first. A file opened
       * from disk or pasted in becomes inline text, and DataModel drops an
       * inline document past the factory's `maxInlineSnapshotBytes`.
       *
       * The standalone app drops `#data=` from
       * the address bar while the list is non-empty or the encoded link would
       * pass its `maxLinkLength`, so a copied link never opens an empty viewer
       * unannounced. A document fetched from a URL never appears here, since
       * the snapshot keeps its filehandle.
       *
       * Empty when `hostRestoresData` is true.
       */
      get unshareableData(): UnshareableData[] {
        if (self.hostRestoresData) {
          return []
        }
        const { data } = self
        // data tracks past the limit also leave the snapshot
        const trackBytes = columnTrackSizes(self.columnTracks)
          .filter(bytes => bytes > maxInlineSnapshotBytes)
          .reduce((a, b) => a + b, 0)
        return (
          [
            ['alignment', data.msa, self.msaFilehandle],
            ['tree', data.tree, self.treeFilehandle],
            ['annotations', data.gff, self.gffFilehandle],
            ['row metadata', data.treeMetadata, self.treeMetadataFilehandle],
          ] as const
        )
          .flatMap<UnshareableData>(([what, text, filehandle]) =>
            !filehandle && text && text.length > maxInlineSnapshotBytes
              ? [{ what, bytes: text.length }]
              : [],
          )
          .concat(
            trackBytes ? [{ what: 'data tracks', bytes: trackBytes }] : [],
          )
          .toSorted((a, b) => b.bytes - a.bytes)
      },
      menuItems() {
        return []
      },
      /**
       * #getter
       * the row table: extra fields per row, keyed by row name, which the
       * `labels`, `rows`, `branches` and row panels read. It is stored as the JSON string
       * `data.treeMetadata`, the name that travels in existing links, so the
       * inline size limit and `treeMetadataFilehandle` cover it. The tree area
       * fit reads it on every layout, so a malformed user-supplied file
       * returns {} instead of throwing out of rendering, and every field is a
       * string by the time a scale sorts it.
       */
      get rowData(): Record<string, Record<string, string> | undefined> {
        const text = self.data.treeMetadata
        if (!text) {
          return {}
        }
        try {
          const parsed: unknown = JSON.parse(text)
          return typeof parsed === 'object' && parsed !== null
            ? Object.fromEntries(
                Object.entries(parsed).map(([name, row]) => [
                  name,
                  stringFields(row),
                ]),
              )
            : {}
        } catch (e) {
          console.error('failed to parse rowData', e)
          return {}
        }
      },
      /**
       * #method
       * one row's fields, the single reader of the row table
       */
      rowDataOf(name: string) {
        return this.rowData[name]
      },
      /**
       * #getter
       * the `rowData` field drawn as each tip's label: the one
       * `labels.encoding.text` names, else `genome`
       */
      get labelField() {
        return self.labels?.encoding?.text?.field ?? 'genome'
      },
      /**
       * #method
       * the text a row's tip label draws: its `labelField` value, else the
       * row name
       */
      labelOf(name: string) {
        return nonEmpty(this.rowDataOf(name)?.[this.labelField]) ?? name
      },
      /**
       * #getter
       * the field names the row table carries, sorted, for a producer or a UI
       * choosing one to encode
       */
      get rowFields(): string[] {
        const fields = new Set<string>()
        for (const row of Object.values(this.rowData)) {
          for (const field of Object.keys(row ?? {})) {
            fields.add(field)
          }
        }
        return [...fields].toSorted((a, b) => a.localeCompare(b))
      },
      /**
       * #getter
       */
      get MSA() {
        const text = self.data.msa
        // uses parseMSA so the named MSAParserType return type is portable
        // to downstream consumers (avoids TS2883 with default exports)
        return text
          ? parseMSA(text, self.currentAlignment, self.msaFormat)
          : null
      },
      /**
       * #getter
       * the annotations the overlay, the legend and the feature marks draw: the
       * GFF's, the `features` layer's, then the file's own per-row lines
       */
      get allAnnotations(): Annotation[] {
        const inline = this.MSA ? inlineAnnotations(this.MSA) : []
        return self.features.length > 0 || inline.length > 0
          ? [
              ...self.annotations,
              ...featuresToAnnotations(self.features),
              ...inline,
            ]
          : self.annotations
      },
      /**
       * #getter
       */
      get actuallyShowDomains() {
        return self.showDomains && this.allAnnotations.length > 0
      },
      /**
       * #getter
       */
      get numColumns() {
        return (this.MSA?.getWidth() ?? 0) - this.blanks.length
      },
      /**
       * #getter
       * `selection`'s columns clamped to the file's
       */
      get selectionFileSpan() {
        const { selection } = self
        const width = this.MSA?.getWidth() ?? 0
        const start = Math.max(1, Math.floor(selection?.start ?? 0))
        const end = Math.min(width, Math.ceil(selection?.end ?? 0))
        return selection && start <= end ? { start, end } : undefined
      },
      /**
       * #getter
       * the file columns `trimToSelection` keeps, or undefined while it keeps
       * every column
       */
      get trimSpan() {
        return self.trimToSelection
          ? (self.heldTrimSpan ?? this.selectionFileSpan)
          : undefined
      },

      /**
       * #getter
       * the tree the file or the alignment gives, before `rows.tree.root`
       */
      get inputTree(): NodeWithIds {
        const text = self.data.tree
        return text
          ? generateNodeIds(parseTree(text))
          : (this.MSA?.getTree() ?? {
              noTree: true,
              children: [],
              id: 'empty',
              name: 'empty',
            })
      },

      /**
       * #getter
       * the tree as the file or the alignment gives it, rerooted where
       * `rows.tree.root` asks. Every node id, and so `collapsed`, `rotated` and
       * `showOnly`, refers to this tree.
       */
      get tree(): NodeWithIds {
        const tree = this.inputTree
        return self.treeRoot && !tree.noTree
          ? rootTree(tree, self.treeRoot)
          : tree
      },

      /**
       * #getter
       * the tests of `rows.filter` that do not read, each with its index and
       * why, which `filteredTree` leaves out
       */
      get unreadRowFilters() {
        const filters: unknown[] = self.rowAxis.filter ?? []
        return filters.flatMap((filter, index) => {
          const problem = predicateProblem(filter)
          return problem === undefined ? [] : [{ index, problem }]
        })
      },

      /**
       * #getter
       * `tree` pruned to the tips `rows.filter` keeps, the whole tree
       * where no filter is set, and undefined where the filter keeps no tip.
       * A test that does not read is left out.
       */
      get filteredTree(): NodeWithIds | undefined {
        const unread = new Set(this.unreadRowFilters.map(f => f.index))
        const filters = (self.rowAxis.filter ?? []).filter(
          (_, index) => !unread.has(index),
        )
        return filters.length > 0
          ? pruneTree(this.tree, name =>
              passesFilters(this.rowDataOf(name), filters),
            )
          : this.tree
      },

      /**
       * #getter
       * the tree the rows follow: `filteredTree`, with the rows of a file
       * with no tree put in `rows.sort` and `facet` order. A filter keeping
       * no row is left unapplied, and `dataWarnings` names it.
       */
      get arrangedTree(): NodeWithIds {
        return arrangeRows(
          this.filteredTree ?? this.tree,
          name => this.rowDataOf(name),
          self.rowAxis.sort,
          self.facet,
        )
      },

      /**
       * #getter
       * the tip orders a `range` clade counts its `tips` in: every tip as the
       * whole tree draws them, collapsed, hidden and out of focus included,
       * and under `rows.filter` the tips it keeps too
       */
      get rangeTipOrders(): string[][] {
        const whole = arrangeRows(
          this.tree,
          name => this.rowDataOf(name),
          self.rowAxis.sort,
          self.facet,
        )
        const filtered = this.filteredTree
        const trees =
          filtered && filtered !== this.tree
            ? [whole, this.arrangedTree]
            : [whole]
        return self.clades.some(clade => clade.range)
          ? trees.map(t =>
              leaves(
                buildTreeRoot(t, {
                  collapsed: [],
                  rotated: self.rotated,
                  order: self.treeOrder,
                  lead: this.treeLeadRows,
                }),
              ).map(leaf => leaf.data.name),
            )
          : []
      },

      /**
       * #getter
       * the row names `rows.sort` lists, which a tree rotates its clades
       * towards. Without a tree `arrangedTree` already puts them first.
       */
      get treeLeadRows() {
        return this.arrangedTree.noTree ? [] : leadRows(self.rowAxis.sort)
      },

      /**
       * #getter
       * one `bracket` clade per band of `facet`. Under a tree a
       * band names its tips, and draws only where they are one clade of the
       * filtered tree; without one, the rows stack by band, and a band names
       * its first and last row.
       */
      get facetClades(): Clade[] {
        const { facet } = self
        const tree = this.arrangedTree
        return facet
          ? facetClades(
              tipNames(tree),
              name => this.rowDataOf(name),
              facet,
              !tree.noTree,
            )
          : []
      },

      /**
       * #getter
       * the labels of the facet bands whose rows are not one clade of the
       * filtered tree, which draw no bracket
       */
      get facetBandsNotClades(): string[] {
        return this.noTree || this.facetClades.length === 0
          ? []
          : bandsNotClades(this.facetClades, this.arrangedHierarchy)
      },

      /**
       * #getter
       * `arrangedTree` as a hierarchy, every clade expanded and none in focus,
       * which the facet bands resolve against
       */
      get arrangedHierarchy() {
        return hierarchy(this.arrangedTree, d => d.children)
      },

      /**
       * #getter
       * Returns the list of row (sequence) names in display order.
       * Part of the public API used by downstream consumers (e.g. jbrowse plugins).
       */
      get rowNames(): string[] {
        return this.leaves.map(n => n.data.name)
      },
      /**
       * #getter
       */
      get rowNamesSet() {
        const rows = new Map<string, number>()
        for (const [index, leaf] of this.leaves.entries()) {
          const { name } = leaf.data
          if (this.drawsNamedRow(leaf) || !rows.has(name)) {
            rows.set(name, index)
          }
        }
        return rows
      },
      /**
       * #getter
       * `clades` resolved to the rows each one covers. The tip names resolve
       * against `tree` rather than `root`, so a clade whose ancestor the user
       * collapsed keeps its rows. One leaf pass over the tree serves every
       * clade. A `range` record names no node, so an `op`, which needs one,
       * drops it. The `facetClades` brackets follow,
       * resolved against `arrangedTree`.
       */
      get resolvedClades(): ResolvedClade[] {
        const facet = this.facetClades
        return self.clades.length === 0 && facet.length === 0
          ? noClades
          : [
              ...(self.clades.length > 0
                ? resolveClades(
                    self.clades,
                    this.treeHierarchy,
                    this.root,
                    this.rangeTipOrders,
                  )
                : []),
              ...(facet.length > 0
                ? resolveClades(facet, this.arrangedHierarchy, this.root, [
                    tipNames(this.arrangedTree),
                  ])
                : []),
            ]
      },
      /**
       * #getter
       * the pixel column reserved at the right of the tree area for the bracket
       * mark, which the tip labels and the tree itself stay clear of. Zero
       * where no clade draws a bar or a label.
       */
      get cladeGutterWidth() {
        const size = self.textSize('small', labelFitFontSize)
        return cladeGutterWidth(
          [...self.clades, ...this.facetClades],
          label => self.measureText(label, size),
          size * labelLineHeight,
        )
      },
      /**
       * #getter
       * whether a tree draws beside the labels: false for a file with no
       * tree, and with the branches hidden
       */
      get treeDrawn() {
        return self.branchesShown && !this.noTree
      },
      /**
       * #getter
       * the leaf names of the whole tree and its depth in levels. The fit
       * reads these, so a collapse or a focus leaves the tree area as it is
       */
      get treeTips() {
        return treeTips(this.tree)
      },
      /**
       * #getter
       * the leaf names of the whole tree
       */
      get tipNames() {
        return new Set(this.treeTips.names)
      },
      /**
       * #method
       * whether a leaf of the drawn tree draws the alignment row of its name. A
       * collapsed clade draws the row its label names, an ancestral sequence,
       * unless a tip has that name: the label is then a support value, and the
       * row is the tip's
       */
      drawsNamedRow(leaf: HierarchyNode) {
        return !isCollapsedClade(leaf) || !this.tipNames.has(leaf.data.name)
      },
      /**
       * #getter
       * the ids in `collapsed` that name a tip, whose row is hidden
       */
      get hiddenTipIds(): string[] {
        const collapsed = new Set(self.collapsed)
        return collapsed.size === 0
          ? []
          : preorder(this.tree)
              .filter(
                node => node.children.length === 0 && collapsed.has(node.id),
              )
              .map(node => node.id)
      },
      /**
       * #getter
       * the whole tree as a hierarchy, every clade expanded and none in focus,
       * which the clade marks resolve against
       */
      get treeHierarchy() {
        return hierarchy(this.tree, d => d.children)
      },
      /**
       * #getter
       * the tip labels sorted once, so a label cut to fit keeps what tells it
       * from the rest
       */
      get tipLabelIndex() {
        return labelIndex(this.treeTips.names.map(name => this.labelOf(name)))
      },
      /**
       * #getter
       * the widest tip label at labelFitFontSize, measured whether or not a
       * zoom hides the labels
       */
      get maxTipLabelWidth() {
        return widestLabel(
          this.treeTips.names.map(name => this.labelOf(name)),
          label => self.measureText(label, labelFitFontSize),
        )
      },
      /**
       * #getter
       * the px the tip labels take across the tree area: the widest label at
       * labelFitFontSize and the gaps either side of it, or 0 with the labels
       * off
       */
      get labelColumnWidth() {
        return self.labelsShown
          ? this.maxTipLabelWidth + (this.treeDrawn ? 10 : 6)
          : 0
      },
      /**
       * #getter
       * the id and name of each track the view offers, shown or hidden, read
       * from what the track is made from. A secondary structure counts before
       * its arcs are resolved, and a bracket highlight before its bands, so a
       * zoom leaves the list as it is
       */
      get trackSources(): { id: string; name: string }[] {
        const { MSA } = this
        const { relativeTo } = self
        const brackets = [
          ...self.highlights,
          ...Object.values(self.transientHighlights).flat(),
        ].some(h => h.mark === 'bracket')
        return [
          ...(MSA?.tracks ?? []).filter(t => !!t.data),
          ...(MSA?.secondaryStructureConsensus
            ? [{ id: 'base-pairs', name: 'Base pairs' }]
            : []),
          ...self.columnTracks,
          ...(this.numColumns > 0 ? computedTracks(this.sequenceType) : []),
          ...(relativeTo !== undefined && this.columns.has(relativeTo)
            ? [{ id: 'reference-row', name: relativeTo }]
            : []),
          ...(brackets
            ? [{ id: 'highlight-brackets', name: 'Highlights' }]
            : []),
        ]
      },
      /**
       * #getter
       * the names of the tracks `tracks` shows
       */
      get shownTrackNames() {
        return this.trackSources
          .filter(track => trackShown(self.tracks, track.id))
          .map(track => track.name)
      },
      /**
       * #getter
       * the px the widest shown track name takes at labelFitFontSize and the
       * gap before it, or 0 with the track labels or their names off
       */
      get trackLabelWidth() {
        return self.trackLabelsShown && self.labelsShown
          ? widestLabel(this.shownTrackNames, name =>
              self.measureText(name, labelFitFontSize),
            ) + 6
          : 0
      },
      /**
       * #getter
       * the tree area width while treeAreaWidth is undefined: the label column
       * beside a tree that widens with its depth, or the widest track name
       * where that is wider, up to maxTreeAreaShare of the view, or the room
       * the row panels leave where there is no alignment. Where that binds,
       * the tree keeps minTreeWidth and the renderer ellipsizes the labels
       */
      get fittedTreeAreaWidth() {
        const chrome = self.marginLeft + this.cladeGutterWidth
        const tree = this.treeDrawn
          ? (self.treeWidth ??
            clamp(
              this.treeTips.depth * pxPerTreeDepth,
              minTreeWidth,
              maxFitTreeWidth,
            ))
          : 0
        const fit = Math.max(
          chrome + tree + this.labelColumnWidth,
          this.trackLabelWidth,
        )
        const room = self.viewInitialized
          ? this.numColumns > 0
            ? self.width * maxTreeAreaShare
            : self.width - this.rowPanelsWidth - self.resizeHandleWidth
          : Infinity
        const cap = Math.max(room, chrome + Math.min(tree, minTreeWidth))
        return Math.ceil(Math.min(fit, cap))
      },
      /**
       * #getter
       * availableHeight where a host fills its container, height otherwise
       */
      get effectiveHeight() {
        return self.availableHeight ?? self.height
      },
      /**
       * #getter
       * the width of the area the tree and its labels draw in, px:
       * treeAreaWidth where set, the fit otherwise
       */
      get effectiveTreeAreaWidth() {
        return self.treeAreaWidth ?? this.fittedTreeAreaWidth
      },
      /**
       * #getter
       * the width of the tree, px: treeWidth where set, otherwise the tree
       * area less the label column, which a zoom hiding the labels gives to
       * the tree
       */
      get effectiveTreeWidth() {
        const labels = this.showTreeText ? this.labelColumnWidth : 0
        return (
          self.treeWidth ??
          Math.max(
            minTreeWidth,
            Math.floor(
              this.effectiveTreeAreaWidth -
                self.marginLeft -
                this.cladeGutterWidth -
                labels,
            ),
          )
        )
      },
      /**
       * #getter
       */
      get showTreeText() {
        return self.labelsShown && self.rowHeight >= minLetterRowHeight
      },
      /**
       * #getter
       */
      get mouseOverRowName() {
        const { mouseRow } = self
        return mouseRow === undefined
          ? undefined
          : this.leaves[mouseRow]?.data.name
      },
      /**
       * #getter
       * Returns insertion info if mouse is hovering over an insertion indicator
       */
      get hoveredInsertion() {
        const { mouseCol, mouseRow } = self
        if (mouseCol !== undefined && mouseRow !== undefined) {
          const leaf = this.leaves[mouseRow]
          if (leaf && this.drawsNamedRow(leaf)) {
            const rowName = leaf.data.name
            const insertion = this.insertionPositions
              .get(rowName)
              ?.find(ins => ins.pos === mouseCol)
            if (insertion) {
              return { rowName, col: mouseCol, letters: insertion.letters }
            }
          }
        }
        return undefined
      },

      /**
       * #getter
       */
      get root() {
        return buildTreeRoot(this.arrangedTree, {
          collapsed: self.collapsed,
          rotated: self.rotated,
          order: self.treeOrder,
          lead: this.treeLeadRows,
          showOnly: self.showOnly,
        })
      },

      /**
       * #getter
       * the tree as Newick in the order and with the root it is drawn, with
       * every clade, collapsed or out of focus
       */
      get treeNewick() {
        return writeNewick(
          buildTreeRoot(this.tree, {
            collapsed: [],
            rotated: self.rotated,
            order: self.treeOrder,
            lead: this.treeLeadRows,
          }),
        )
      },

      /**
       * #getter
       * height of the band the tree overview draws in, zero when it is off
       */
      get treeOverviewHeight() {
        return self.overviewShown ? self.overviewHeight : 0
      },

      /**
       * #getter
       * the whole tree laid out for the overview, or undefined when the
       * overview is off. The focus is left out, so the focused subtree draws
       * inside the whole tree, and the collapsed clades are folded, since
       * those are rows the view no longer has. `x` is in tip-index space and
       * `len` is a fraction of the root-to-tip length, so one layout serves
       * any band size.
       */
      get treeOverviewLayout() {
        if (!self.overviewShown) {
          return undefined
        }
        const layout = layoutTree(
          buildTreeRoot(this.tree, {
            collapsed: self.collapsed,
            rotated: self.rotated,
            order: self.treeOrder,
            lead: this.treeLeadRows,
          }),
          { rowHeight: 1, treeWidth: 1 },
        )
        return {
          root: layout.root,
          numTips: layout.leaves.length,
          maxDepthToLeaf: layout.root.depthToLeaf,
          showBranchLen: self.branchLengths && layout.rootToTipLength > 0,
        }
      },

      /**
       * #getter
       * the `clades` bands and brackets in the overview's own row space,
       * which the focus does not narrow. A record with only an `op` draws
       * nothing there
       */
      get treeOverviewClades(): ResolvedClade[] {
        const layout = this.treeOverviewLayout
        const marked = self.clades.filter(clade => clade.mark !== undefined)
        return layout && marked.length > 0
          ? resolveClades(
              marked,
              this.treeHierarchy,
              layout.root,
              this.rangeTipOrders,
            )
          : noClades
      },

      /**
       * #getter
       * the inclusive tip rows the focused subtree covers in the overview,
       * which is the box drawn on it. undefined with no focus
       */
      get treeOverviewFocusRows(): [number, number] | undefined {
        const layout = this.treeOverviewLayout
        if (!layout || !self.showOnly) {
          return undefined
        }
        const node = find(layout.root, n => n.data.id === self.showOnly)
        return node ? tipRange(node) : undefined
      },

      /**
       * #method
       * the subtree a point `y` pixels down the tree overview picks: the
       * deepest one whose tip range covers every row under that pixel, with
       * the rows it covers. A pixel stands for several tips on a large tree,
       * which is what keeps the pick off the individual tips. undefined when
       * the overview is off or the point picks the whole tree.
       */
      treeOverviewHit(y: number) {
        const layout = this.treeOverviewLayout
        if (!layout) {
          return undefined
        }
        const { root, numTips } = layout
        const perPixel = numTips / self.overviewHeight
        const first = clamp(Math.floor(y * perPixel), 0, numTips - 1)
        const last = clamp(
          Math.ceil((y + 1) * perPixel) - 1,
          first,
          numTips - 1,
        )
        let node = nodeCoveringRows(root, first + 0.5, last + 0.5)
        // focusing one tip leaves a single row on screen, so the pick lifts to
        // the subtree that tip sits in
        while (!node.children && node.parent) {
          node = node.parent
        }
        return node === root
          ? undefined
          : { id: node.data.id, rows: tipRange(node) }
      },

      /**
       * #getter
       * the width of each drawn row panel, a `fit` text panel's the widest of
       * its texts at the size it draws, plus its padding
       */
      get rowPanelWidths() {
        const size =
          self.text?.size === undefined
            ? labelFitFontSize
            : Math.min(self.textSize('base', labelFitFontSize), self.rowHeight)
        return self.drawnRowPanels.map(({ panel }) =>
          rowPanelWidth(
            panel,
            self,
            ({ encoding }) =>
              Math.ceil(
                widestLabel(
                  [...rowTexts(this.rowData, encoding.text.field).values()],
                  text => self.measureText(text, size),
                ),
              ) +
              2 * textPanelPadding,
          ),
        )
      },
      /**
       * #getter
       * the pixel column the row panels occupy between the tree and the
       * alignment, the sum of each record's width
       */
      get rowPanelsWidth() {
        return sum(this.rowPanelWidths)
      },
      /**
       * #getter
       * height of the band the row panel headers draw in, which is zero with
       * no row panels and leaves the top area as it was
       */
      get rowPanelsHeaderHeight() {
        const { drawnRowPanels, text } = self
        const size = text?.size
        const { family } = self.fontFace
        return drawnRowPanels.length === 0
          ? 0
          : size === undefined
            ? rowPanelHeaderHeight
            : Math.ceil(
                Math.max(
                  ...drawnRowPanels.map(({ panel }, drawn) => {
                    const header = rowPanelHeader(panel)
                    return panel.mark === 'bar' || panel.mark === 'point'
                      ? size * 1.4 + headerAxisHeight
                      : headerRunsAcross(
                            { width: this.rowPanelWidths[drawn]!, header },
                            size,
                            family,
                          )
                        ? size * 1.4
                        : Math.min(
                            rowPanelHeaderHeight,
                            self.measureText(header, size) + 6,
                          )
                  }),
                ),
              )
      },
      /**
       * #getter
       * widget width minus the tree area and the row panels gives the space
       * for the MSA
       */
      get msaAreaWidth() {
        return (
          self.width -
          this.effectiveTreeAreaWidth -
          this.rowPanelsWidth -
          self.resizeHandleWidth
        )
      },

      /**
       * #getter
       * the right edge the tip labels end at, which is the tree area less the
       * margin and the bracket gutter
       */
      get treeAreaWidthMinusMargin() {
        return (
          this.effectiveTreeAreaWidth - self.marginLeft - this.cladeGutterWidth
        )
      },
      /**
       * #getter
       * the columns `hideGaps` hides, ascending: those where at least
       * `allowedGappyness` percent of the displayed rows with a sequence have
       * a gap, so at 100 the columns holding only gaps. A collapsed clade and
       * a tree tip the alignment lacks have no sequence, and are not counted
       */
      get gappyColumns() {
        const { hideGaps, allowedGappyness } = self
        if (!hideGaps) {
          return []
        }
        const numRows = this.rowSequences.length
        const { fileColumnCounts } = this
        const threshold = Math.max(
          1,
          Math.ceil((allowedGappyness / 100) * numRows),
        )
        const { keepReferenceColumns, relativeTo } = self
        const reference =
          keepReferenceColumns && relativeTo !== undefined
            ? this.MSA?.getRow(relativeTo)
            : undefined
        const blanks: number[] = []
        for (let i = 0; i < fileColumnCounts.numColumns; i++) {
          const kept =
            reference !== undefined &&
            i < reference.length &&
            (reference.charCodeAt(i) - 45) >>> 0 > 1
          if (!kept && fileColumnCounts.gapCount(i) >= threshold) {
            blanks.push(i)
          }
        }
        return sameGappyColumns(self, blanks)
      },
      /**
       * #getter
       * the hidden columns, ascending: the gappy ones `hideGaps` hides and
       * those outside the selection `trimToSelection` hides. Every conversion
       * between file and visible columns reads this one list.
       */
      get blanks() {
        const { gappyColumns, trimSpan } = this
        return trimSpan
          ? trimBlanks(
              gappyColumns,
              trimSpan.start - 1,
              trimSpan.end,
              this.MSA?.getWidth() ?? 0,
            )
          : gappyColumns
      },
      /**
       * #getter
       * each row's residues in hidden gappy columns, as the visible column
       * they fall before and the letters. The columns a trim hides mark no
       * insertion.
       */
      get insertionPositions() {
        const { gappyColumns, rowSequences, trimSpan } = this
        const result = new Map<string, { pos: number; letters: string }[]>()
        const from = trimSpan ? trimSpan.start - 1 : 0
        const inside = trimSpan
          ? blanksWithin(gappyColumns, from, trimSpan.end)
          : gappyColumns
        for (const [name, seq] of inside.length > 0 ? rowSequences : []) {
          const insertions = computeRowInsertions(
            inside,
            seq.slice(from, trimSpan?.end),
          )
          if (insertions.length > 0) {
            result.set(name, insertions)
          }
        }
        return result
      },
      /**
       * #getter
       * each displayed row with an MSA row, as `[name, sequence]`
       */
      get rowSequences() {
        const MSA = this.MSA
        return this.leaves
          .filter(leaf => this.drawsNamedRow(leaf))
          .map(leaf => [leaf.data.name, MSA?.getRow(leaf.data.name)] as const)
          .filter((f): f is [string, string] => !!f[1])
      },
      /**
       * #getter
       * number of rows on screen: the leaf count, which includes tree leaves
       * with no matching MSA row (drawn blank), unlike `rowSequences.length`.
       */
      get numRows() {
        return this.leaves.length
      },

      /**
       * #method
       * index of the global column holding each ungapped sequence position of a
       * row. The domain overlay resolves thousands of these per redraw. Built
       * lazily per row and cached on the parse.
       */
      seqPosIndex(rowName: string): Int32Array | undefined {
        const MSA = this.MSA
        if (!MSA) {
          return undefined
        }
        let cache = seqPosIndexCache.get(MSA)
        if (!cache) {
          cache = new Map()
          seqPosIndexCache.set(MSA, cache)
        }
        let index = cache.get(rowName)
        if (!index) {
          const seq = MSA.getRow(rowName)
          if (!seq) {
            return undefined
          }
          index = buildSeqPosIndex(seq)
          cache.set(rowName, index)
        }
        return index
      },

      /**
       * #method
       * the row's aligned sequence by the name the tree gives it, including
       * rows a collapsed clade hides. `MSA.getRow` resolves a FASTA name whose
       * colon a Newick tool wrote as an underscore, which `rowMap` does not
       */
      rowSequence(name: string) {
        return nonEmpty(this.MSA?.getRow(name))
      },
      /**
       * #getter
       * every sequence in the alignment, keyed by the alignment's own row
       * names, including rows a collapsed clade hides
       */
      get rowMap() {
        const MSA = this.MSA
        return new Map(
          MSA?.getNames()
            .map(name => [name, MSA.getRow(name)] as const)
            .filter(([, seq]) => !!seq),
        )
      },
      /**
       * #getter
       */
      get columns() {
        const columns2d = this.columns2d
        return new Map(
          this.rowSequences.map(
            (row, index) => [row[0], columns2d[index]!] as const,
          ),
        )
      },
      /**
       * #getter
       */
      get columns2d() {
        const { blanks } = this
        return this.rowSequences.map(([, str]) =>
          skipBlanks(blanks, str).toUpperCase(),
        )
      },
      /**
       * #getter
       */
      get fontSize() {
        return fontSizeFor(self.rowHeight)
      },
      /**
       * #getter
       * the residues and gaps of every column of the file over the displayed
       * rows, hidden columns included. `gappyColumns` reads which columns to
       * hide from it, so a change of the threshold or the trim counts nothing
       * again
       */
      get fileColumnCounts() {
        return columnCountsFromRows(
          this.rowSequences.map(([, seq]) => seq),
          this.MSA?.getWidth() ?? 0,
        )
      },
      /**
       * #getter
       * `fileColumnCounts` over the visible columns
       */
      get colStats() {
        return this.fileColumnCounts.withoutColumns(this.blanks)
      },

      /**
       * #getter
       * Detects sequence type based on letters present in the alignment.
       * Returns 'dna', 'rna', or 'amino'. Hidden columns count, so trimming
       * to a few columns keeps the type.
       */
      get sequenceType(): 'dna' | 'rna' | 'amino' {
        return sequenceTypeOf(this.fileColumnCounts.letterTotals)
      },

      /**
       * #getter
       * Pre-computed consensus letter and percent identity color per column.
       * Used by percent_identity_dynamic color scheme.
       */
      get colConsensus() {
        const { colStats } = this
        return Array.from({ length: colStats.numColumns }, (_, col) => {
          const total = colStats.total(col)
          let maxCount = 0
          let letter = ''
          colStats.forEachResidue(col, (slot, count) => {
            if (count > maxCount) {
              maxCount = count
              letter = letterOfResidueSlot(slot)
            }
          })
          const proportion = total ? maxCount / total : 0
          return {
            letter,
            color:
              proportion > 0.4
                ? `hsl(240, 30%, ${100 * Math.max(1 - proportion / 3, 0.3)}%)`
                : undefined,
          }
        })
      },

      /**
       * #getter
       * the letter a residue is read against in each visible column where the
       * `relativeTo` row has a gap and `consensusInGaps` is on: the column's
       * commonest residue, where at least two rows and more than half of its
       * residues hold it, else ''. Undefined when nothing is read that way.
       */
      get gapConsensus() {
        const { relativeTo, consensusInGaps } = self
        const reference =
          consensusInGaps && relativeTo !== undefined
            ? this.columns.get(relativeTo)
            : undefined
        const { colStats } = this
        return reference === undefined
          ? undefined
          : Array.from({ length: reference.length }, (_, col) => {
              const gap = reference[col] === '-' || reference[col] === '.'
              let best = 0
              let residues = 0
              let letter = ''
              if (gap) {
                colStats.forEachResidue(col, (slot, count) => {
                  residues += count
                  if (count > best) {
                    best = count
                    letter = letterOfResidueSlot(slot)
                  }
                })
              }
              return best >= 2 && 2 * best > residues ? letter : ''
            })
      },

      /**
       * #getter
       * Pre-computed ClustalX colors per column.
       * Returns a map of letter -> color for each column.
       * ref http://www.jalview.org/help/html/colourSchemes/clustal.html
       */
      get colClustalX() {
        const { colStats } = this
        return Array.from({ length: colStats.numColumns }, (_, col) =>
          clustalXColumnColors(colStats, col),
        )
      },

      /**
       * #getter
       * Pre-computed similarity shades per column, for blosum62_dynamic.
       * Returns a map of letter -> color for each column. Amino acids shade by
       * BLOSUM62 similarity to the rest of the column, and an alignment of
       * nucleotides by identity, since the matrix names amino acids.
       */
      get colSimilarity() {
        const { colStats, sequenceType } = this
        const columnColors =
          sequenceType === 'amino' ? blosum62ColumnColors : identityColumnColors
        return Array.from({ length: colStats.numColumns }, (_, col) =>
          columnColors(colStats, col),
        )
      },

      /**
       * #getter
       * Conservation score per column using Shannon entropy (biojs-msa style).
       * Conservation = (1 - H/Hmax) * (1 - gapFraction)
       * Returns values 0-1 where 1 = fully conserved, 0 = no conservation.
       */
      get conservation() {
        const { colStats, alphabetMaxBits } = this
        return Array.from({ length: colStats.numColumns }, (_, col) => {
          const total = colStats.total(col)
          const gapCount = colStats.gapCount(col)
          return total > gapCount
            ? Math.max(0, 1 - colStats.entropy(col) / alphabetMaxBits) *
                (1 - gapCount / total)
            : 0
        })
      },
      /**
       * #getter
       * The information content of a fully conserved column, in bits, which
       * depends on the alphabet. Both the entropy ceiling `conservation`
       * normalizes against and the y-axis ceiling of the sequence logo track.
       */
      get alphabetMaxBits() {
        return maxBitsFor(this.sequenceType)
      },
      /**
       * #getter
       * Per-column conservation of physicochemical property class (amino acids
       * only). Surfaces conservative-substitution sites that identity-based
       * conservation misses. Empty for nucleotide alignments.
       */
      get propertyConservation() {
        return this.sequenceType === 'amino'
          ? calculatePropertyConservation(this.colStats)
          : []
      },
      /**
       * #getter
       * `root` laid out on new nodes in row and branch-length units, read in
       * pixels through `rowHeight` and `effectiveTreeWidth`. A zoom leaves it
       * and every node in it as they are, and an observer reading a node's `x`
       * or `len` observes the size it scales by.
       */
      get treeLayout() {
        const treeWidth = () => this.effectiveTreeWidth
        return layoutTree(this.root, {
          get rowHeight() {
            return self.rowHeight
          },
          get treeWidth() {
            return treeWidth()
          },
        })
      },

      /**
       * #getter
       * the laid-out tree, with pixel positions on every node
       */
      get hierarchy(): HierarchyNode {
        return this.treeLayout.root
      },

      /**
       * #getter
       */
      get totalHeight() {
        return this.leaves.length * self.rowHeight
      },

      /**
       * #getter
       */
      get leaves(): HierarchyNode[] {
        return this.treeLayout.leaves
      },

      /**
       * #getter
       * branch-length extent of the displayed tree, root to farthest tip, in
       * the tree's own units
       */
      get rootToTipLength() {
        return this.treeLayout.rootToTipLength
      },

      /**
       * #getter
       * pixels per unit of branch length in the phylogram layout, 0 in
       * cladogram mode. The tree's scale bar uses it.
       */
      get pxPerBranchLength() {
        const max = this.rootToTipLength
        return this.branchLengthsEffective && max
          ? this.effectiveTreeWidth / max
          : 0
      },

      /**
       * #getter
       * max topological depth to a tip, used to scale cladogram x-positions
       */
      get maxDepthToLeaf() {
        return this.treeLayout.root.depthToLeaf
      },

      /**
       * #getter
       */
      get allBranchesLength0() {
        return this.rootToTipLength === 0
      },

      /**
       * #getter
       * effective branchLengths accounting for allBranchesLength0
       */
      get branchLengthsEffective() {
        return this.allBranchesLength0 ? false : self.branchLengths
      },
    }))
    .views(self => ({
      /**
       * #getter
       */
      get totalWidth() {
        return self.numColumns * self.colWidth
      },
    }))

    .views(self => ({
      /**
       * #getter
       */
      get showMsaLetters() {
        return (
          self.lettersShown &&
          self.rowHeight >= minLetterRowHeight &&
          self.colWidth >= minLetterColWidth &&
          self.colWidth > self.rowHeight / 2
        )
      },
    }))
    .views(self => {
      // a spec is a frozen value, so it keys its computed until setColumnTracks
      // replaces it
      const columnTrackModels = new WeakMap<
        ColumnTrackSpec,
        IComputedValue<BasicTrack>
      >()
      return {
        /**
         * #getter
         * a data track's values, string, arcs or spans, projected from its
         * row's residues onto alignment columns when it names a row, and onto
         * the visible columns when gappy ones are hidden. A bar or rect
         * track's `raw` holds its numbers, undefined where it has none, and a
         * bar's `values` the fraction of the track's height each draws at
         * through `encoding.y.scale`
         */
        get columnTrackContent() {
          const { MSA, blanks } = self
          const width = MSA?.getWidth() ?? 0
          const project = <T>(track: ColumnTrackSpec, items: T[], fill: T) => {
            if (!track.row) {
              return items
            }
            const out = Array.from({ length: width }, () => fill)
            const index = self.seqPosIndex(track.row)
            items.forEach((item, seqPos) => {
              const col = index?.[seqPos]
              if (col !== undefined) {
                out[col] = item
              }
            })
            return out
          }
          const skip = <T>(items: T[]) => dropBlanks(blanks, items)
          // an arc endpoint maps row residue -> column -> visible column.
          // visibleColsBefore, not globalColToVisibleCol, so an endpoint in a
          // hidden column moves to the next visible one and the arc stays. One
          // ending past the last visible column draws nothing
          const resolve = (track: ColumnTrackSpec, pos: number) => {
            const col = track.row
              ? self.seqPosIndex(track.row)?.[pos - 1]
              : pos - 1
            if (col === undefined || col < 0 || col >= width) {
              return undefined
            }
            return visibleColsBefore(blanks, col)
          }
          // a span's visible columns, its end exclusive. An end past the row
          // or the alignment clamps to its last column, and a span lying on
          // hidden columns alone draws nothing
          const spanCols = (track: ColumnTrackSpec, annotation: Annotation) => {
            const first = Math.min(annotation.start, annotation.end)
            const last = Math.max(annotation.start, annotation.end)
            const index = track.row ? self.seqPosIndex(track.row) : undefined
            const length = track.row ? (index?.length ?? 0) : width
            const startGlobal = index ? index[first - 1] : first - 1
            const endGlobal = index
              ? index[Math.min(last, length) - 1]
              : Math.min(last, length) - 1
            if (
              startGlobal === undefined ||
              endGlobal === undefined ||
              startGlobal < 0 ||
              startGlobal >= width
            ) {
              return undefined
            }
            const startCol = visibleColsBefore(blanks, startGlobal)
            const endCol = visibleColsBefore(blanks, endGlobal + 1)
            return startCol < endCol
              ? { annotation, startCol, endCol }
              : undefined
          }
          return new Map<
            string,
            {
              values?: number[]
              raw?: (number | undefined)[]
              data?: string
              arcs?: Arc[]
              spans?: ColumnSpan[]
            }
          >(
            self.columnTracks.map(track => {
              if (track.mark === 'features') {
                const unlaned = trackAnnotations(track)
                  .filter(annotation => !self.annotationHidden(annotation))
                  .map(annotation => spanCols(track, annotation))
                  .filter(notEmpty)
                const spans =
                  panelLanes(track.position, [[track.id, unlaned]]).get(
                    track.id,
                  ) ?? []
                return [track.id, { spans }] as const
              }
              if (track.mark === 'link') {
                const arcs = (track.arcs ?? [])
                  .map(arc => {
                    const given = {
                      start: Math.min(arc.start, arc.end),
                      end: Math.max(arc.start, arc.end),
                    }
                    const start = resolve(track, given.start)
                    const end = resolve(track, given.end)
                    return start !== undefined &&
                      end !== undefined &&
                      start < end &&
                      end < self.numColumns
                      ? {
                          start,
                          end,
                          color: arc.color,
                          value: arc.value,
                          name: arc.name,
                          given,
                        }
                      : undefined
                  })
                  .filter(notEmpty)
                return [track.id, { arcs }] as const
              }
              if (track.mark === 'bar' || track.mark === 'rect') {
                const raw = skip(
                  project(
                    track,
                    trackNumbers(track).map(finiteNumber),
                    undefined,
                  ),
                )
                const valueScale = barTrackScale(
                  track.encoding?.y?.scale,
                  trackNumbers(track).flatMap(v => finiteNumber(v) ?? []),
                )
                const fraction = valuePosition(valueScale, [0, 1])
                const log = valueScale.type === 'log'
                return [
                  track.id,
                  track.mark === 'bar'
                    ? {
                        raw,
                        values: raw.map(v =>
                          v === undefined || (log && v <= 0) ? 0 : fraction(v),
                        ),
                      }
                    : { raw },
                ] as const
              }
              const data = skip(
                project(track, trackLetters(track).split(''), ' '),
              )
              return [track.id, { data: data.join('') }] as const
            }),
          )
        },
        /**
         * #method
         * the height a track draws at: what the user dragged its divider to,
         * then the height its snapshot asked for, then its kind's default. Only
         * a text track falls through to rowHeight
         */
        trackHeight(kind: TrackKind, id: string, given?: number) {
          return (
            self.tracks.get(id)?.height ??
            given ??
            defaultTrackHeights[kind] ??
            self.rowHeight
          )
        },
        /**
         * #method
         * the track a column track spec draws as, computed once per spec. A
         * text track's height falls through to rowHeight, and its own computed
         * confines the vertical zoom to it, so a sibling keeps its object and
         * its canvas skips the redraw
         */
        columnTrackModel(track: ColumnTrackSpec): BasicTrack {
          let computedModel = columnTrackModels.get(track)
          if (!computedModel) {
            computedModel = computed(() => {
              const content = this.columnTrackContent.get(track.id)
              const lanes = content?.spans?.[0]?.laneCount ?? 1
              return {
                model: {
                  id: track.id,
                  name: track.name,
                  kind: track.mark,
                  resizable: resizableKinds.has(track.mark),
                  height: this.trackHeight(
                    track.mark,
                    track.id,
                    track.height ??
                      (track.mark === 'features'
                        ? lanes * featureLaneHeight
                        : undefined),
                  ),
                  barColor: trackConstantColor(track),
                  arcColor: trackConstantColor(track),
                  data: content?.data,
                  arcs: content?.arcs,
                  row: track.row,
                  spans: content?.spans,
                },
              }
            })
            columnTrackModels.set(track, computedModel)
          }
          return computedModel.get()
        },
        /**
         * #getter
         */
        get columnTrackModels(): BasicTrack[] {
          return self.columnTracks.map(track => this.columnTrackModel(track))
        },
      }
    })
    .views(self => ({
      /**
       * #getter
       */
      get secondaryStructureConsensus() {
        return self.MSA?.secondaryStructureConsensus
      },

      /**
       * #getter
       * the base pairs of the consensus secondary structure, as arcs, in
       * visible column space. The full string is parsed so hidden columns keep
       * their partners, and an end in a hidden column moves to its visible
       * neighbor, as a column track's arc does. A pair whose ends meet once
       * the columns between them are hidden draws nothing
       */
      get secondaryStructureArcs(): Arc[] | undefined {
        const { blanks } = self
        const ss = this.secondaryStructureConsensus
        if (!ss) {
          return undefined
        }
        const visible = (col: number) => visibleColsBefore(blanks, col)
        const width = self.numColumns
        return parseWuss(ss)
          .map(({ start, end, pseudoknot }) => ({
            start: visible(start),
            end: visible(end),
            color: pseudoknot ? PSEUDOKNOT_ARC : HELIX_ARC,
          }))
          .filter(arc => arc.start < arc.end && arc.end < width)
      },

      /**
       * #getter
       */
      get adapterTrackModels(): BasicTrack[] {
        const { MSA, blanks } = self
        const tracks = (MSA?.tracks ?? []).filter(t => !!t.data)
        if (tracks.length === 0) {
          // return before reading rowHeight, so zooming does not rebuild the
          // list and redraw every track canvas
          return []
        }
        const { rowHeight } = self
        return tracks.map(t => ({
          model: {
            ...t,
            kind: 'text' as const,
            data: skipBlanks(blanks, t.data!),
            height: rowHeight,
          },
        }))
      },

      /**
       * #getter
       * the consensus secondary structure as a track, when there is one. A
       * separate getter keeps the object stable across zoom, so its canvas
       * does not redraw
       */
      get basePairTrackModels(): BasicTrack[] {
        const arcs = this.secondaryStructureArcs
        return arcs?.length
          ? [
              {
                model: {
                  id: 'base-pairs',
                  name: 'Base pairs',
                  kind: 'link' as const,
                  resizable: true,
                  height: self.trackHeight('link', 'base-pairs'),
                  arcs,
                },
              },
            ]
          : []
      },

      /**
       * #getter
       * the tracks computed from the alignment; they depend on their heights
       * and the alphabet, not on zoom
       */
      get computedTrackModels(): BasicTrack[] {
        return computedTracks(self.sequenceType).map(model => ({
          model: {
            ...model,
            resizable: resizableKinds.has(model.kind),
            height: self.trackHeight(model.kind, model.id),
          },
        }))
      },

      /**
       * #getter
       * the reference row (`relativeTo`) repeated above the alignment, so it
       * stays in view while the rows compared against it scroll
       */
      get referenceTrackModels(): BasicTrack[] {
        const { relativeTo } = self
        const data =
          relativeTo === undefined ? undefined : self.columns.get(relativeTo)
        return relativeTo === undefined || data === undefined
          ? []
          : [
              {
                model: {
                  id: 'reference-row',
                  name: relativeTo,
                  kind: 'reference' as const,
                  data,
                  height: self.rowHeight,
                },
              },
            ]
      },

      /**
       * #method
       * a highlight label with `{residue}` and `{position}` filled in from the
       * row's letter at `start`, which is how the `175` shorthand draws "R175"
       */
      fillHighlightLabel(label: string, row?: string, start?: number) {
        if (!label.includes('{')) {
          return label
        }
        const col =
          row && start !== undefined
            ? self.seqPosIndex(row)?.[start - 1]
            : undefined
        const residue =
          row && col !== undefined ? (self.MSA?.getRow(row)[col] ?? '') : ''
        return label
          .replaceAll('{residue}', residue)
          .replaceAll('{position}', start === undefined ? '' : String(start))
      },

      /**
       * #getter
       * `highlights` projected onto what is on screen: residue spans go
       * through the named row's gap structure, column spans through the
       * hidden-column list, and a span that lands entirely on hidden columns
       * is dropped. Row names that match no row are ignored.
       */
      get resolvedHighlights(): ResolvedHighlight[] {
        const { rowNamesSet, transientHighlights } = self
        // persisted highlights first, so transient ones draw on top
        const all = [
          ...self.highlights.map(h => ({ ...h, transient: false })),
          ...Object.values(transientHighlights)
            .flat()
            .map(h => ({ ...h, transient: true })),
        ]
        return all.flatMap(
          ({ row, rows, start, end, label, color, mark, transient }) => {
            const base = {
              label: label && this.fillHighlightLabel(label, row, start),
              color,
              row,
              start,
              end,
              mark: mark ?? 'band',
              transient,
              key: JSON.stringify([row, rows, start, end, label, transient]),
            }
            if (rows) {
              const rowIndices = rows
                .map(name => rowNamesSet.get(name))
                .filter(notEmpty)
              return rowIndices.length ? [{ ...base, rowIndices }] : []
            }
            if (start === undefined || end === undefined) {
              return []
            }
            const span = this.visibleSpan({ row, start, end })
            return span ? [{ ...base, ...span, rowIndices: [] }] : []
          },
        )
      },

      /**
       * #getter
       * every track the view offers, shown or hidden
       */
      get allTracks(): BasicTrack[] {
        return [
          ...this.adapterTrackModels,
          ...this.basePairTrackModels,
          ...self.columnTrackModels,
          // every computed track reads the alignment's columns, and a tree, a
          // GFF and a features panel draw a figure with none
          ...(self.numColumns > 0 ? this.computedTrackModels : []),
          ...this.referenceTrackModels,
          ...this.highlightTrackModels,
        ]
      },

      /**
       * #getter
       * the column-span highlights as labeled brackets, last so they sit
       * against the alignment their bands cross, in as many lanes as their
       * labels need at the current `colWidth`
       */
      get highlightTrackModels(): BasicTrack[] {
        const labelSize = self.textSize('base', highlightLabelFontSize)
        const bands = packHighlightBands(
          this.resolvedHighlights,
          self.colWidth,
          label => self.measureText(label, labelSize),
        )
        return bands.length === 0
          ? []
          : [
              {
                model: {
                  id: 'highlight-brackets',
                  name: 'Highlights',
                  kind: 'highlights' as const,
                  height: highlightTrackHeight(bands),
                  bands,
                },
              },
            ]
      },

      /**
       * #getter
       * the tracks `allTracks` offers that `tracks` or their default shows
       */
      get shownTracks() {
        return this.allTracks.filter(f => trackShown(self.tracks, f.model.id))
      },

      /**
       * #getter
       */
      get showHorizontalScrollbar() {
        return overflows(self.totalWidth, self.msaAreaWidth)
      },

      /**
       * #method
       * Return the character a row holds at a visible column: a residue, or
       * the gap character (`-` or `.`) on a gap. Undefined for a row name the
       * alignment does not have or a column past the row's end.
       *
       * @param rowName - The name of the row
       * @param visibleCol - The visible column index (what the user sees on screen)
       * @returns The character at that position
       */
      visibleColToRowLetter(rowName: string, visibleCol: number) {
        return self.rowSequence(rowName)?.[
          this.visibleColToGlobalCol(visibleCol)
        ]
      },

      /**
       * #method
       * Convert a visible column to a row-specific sequence position (0-based).
       * Returns undefined if the position is a gap in the sequence.
       *
       * Public API, like the sibling converters (visibleColToGlobalCol,
       * seqPosToVisibleCol, globalColToVisibleCol, seqPosToGlobalCol) hosts
       * use to translate between columns and residue positions. Keep them
       * stable.
       *
       * @param rowName - The name of the row
       * @param visibleCol - The visible column index
       * @returns The sequence position (0-based), or undefined if it's a gap
       */
      visibleColToSeqPos(rowName: string, visibleCol: number) {
        // binary search: this runs on every mouse move, and scanning a
        // 30k-column row per event takes the whole frame
        return seqPosOfGlobalCol(
          self.seqPosIndex(rowName),
          this.visibleColToGlobalCol(visibleCol),
        )
      },

      /**
       * #method
       * Convert a visible column to a row-specific sequence position (1-based).
       * Returns undefined if the position is a gap in the sequence.
       *
       * @param rowName - The name of the row
       * @param visibleCol - The visible column index
       * @returns The sequence position (1-based), or undefined if it's a gap
       */
      visibleColToSeqPosOneBased(rowName: string, visibleCol: number) {
        const val = this.visibleColToSeqPos(rowName, visibleCol)
        return val !== undefined ? val + 1 : undefined
      },

      /**
       * #method
       * Convert a global column index to a visible column index.
       * Returns undefined if the column is hidden (in blanks).
       * This is the inverse of visibleColToGlobalCol.
       *
       * @param globalCol - The global column index in the full MSA
       * @returns The visible column index, or undefined if the column is hidden
       */
      globalColToVisibleCol(globalCol: number) {
        return globalColToVisibleCol(self.blanks, globalCol)
      },

      /**
       * #method
       * Convert a visible column index (what a mouse handler reports) to a
       * column of the full alignment. A host indexing its own per-column data
       * needs this when columns are hidden.
       *
       * @param visibleCol - The visible column index
       * @returns The global column index in the full MSA
       */
      visibleColToGlobalCol(visibleCol: number) {
        return visibleColToGlobalCol(self.blanks, visibleCol)
      },

      /**
       * #method
       * Convert a sequence position (ungapped) to a global column index.
       * Returns undefined for a row name the alignment does not have.
       *
       * @param rowName - The name of the row
       * @param seqPos - The sequence position (0-based, ungapped)
       * @returns The global column index in the full MSA, or undefined
       */
      seqPosToGlobalCol(rowName: string, seqPos: number) {
        const seq = self.rowSequence(rowName)
        if (seq === undefined) {
          return undefined
        }
        const col = self.seqPosIndex(rowName)?.[seqPos]
        // past the end of the ungapped sequence: 0 for the degenerate all-gap
        // row, otherwise one past the last column
        return col ?? (seqPos === 0 ? 0 : seq.length)
      },

      /**
       * #method
       * the global column of a span's last residue, clamping a position past
       * the end of the row to its last residue. Undefined for a row name the
       * alignment does not have, or a row with no residues.
       *
       * @param rowName - The name of the row
       * @param seqPos - The sequence position (0-based, ungapped)
       */
      seqEndToGlobalCol(rowName: string, seqPos: number) {
        const index = self.seqPosIndex(rowName)
        return index && index.length > 0
          ? index[Math.min(seqPos, index.length - 1)]
          : undefined
      },

      /**
       * #method
       * Convert a sequence position (ungapped) directly to a visible column index.
       * Unlike seqPosToGlobalCol, a position the row has no residue at gives
       * undefined, so a host lights no column for it.
       *
       * @param rowName - The name of the row
       * @param seqPos - The sequence position (0-based, ungapped)
       * @returns The visible column index, or undefined if the column is hidden
       * or the row has no residue there
       */
      seqPosToVisibleCol(rowName: string, seqPos: number) {
        const globalCol = self.seqPosIndex(rowName)?.[seqPos]
        return globalCol === undefined
          ? undefined
          : this.globalColToVisibleCol(globalCol)
      },

      /**
       * #method
       * the visible columns a span covers, in highlight coordinates: `start`
       * and `end` are 1-based residues of `row`, or columns of the file
       * without it. A fractional position, as a zoom gesture reports one,
       * widens to the whole residue or column it falls in. A span entirely on
       * hidden columns, or naming a row the alignment lacks, gives undefined.
       */
      visibleSpan({ row, start: rawStart, end: rawEnd }: Region) {
        const { blanks } = self
        const start = Math.max(1, Math.floor(rawStart))
        const end = Math.ceil(rawEnd)
        let startGlobal = start - 1
        let endGlobal = Math.min(end, self.MSA?.getWidth() ?? end) - 1
        if (row !== undefined) {
          const rowStart = this.seqPosToGlobalCol(row, start - 1)
          const rowEnd = this.seqEndToGlobalCol(row, end - 1)
          if (rowStart === undefined || rowEnd === undefined) {
            return undefined
          }
          startGlobal = rowStart
          endGlobal = rowEnd
        }
        const startCol =
          this.globalColToVisibleCol(startGlobal) ??
          visibleColsBefore(blanks, startGlobal)
        const endCol =
          this.globalColToVisibleCol(endGlobal) ??
          visibleColsBefore(blanks, endGlobal) - 1
        return startCol <= endCol ? { startCol, endCol } : undefined
      },

      /**
       * #getter
       * `rowCoordinates` keyed by row, the last record naming a row winning
       */
      get rowCoordinatesByRow() {
        return coordinatesByRow(self.rowCoordinates)
      },

      /**
       * #method
       * a residue of a row as the tooltips print it: `name:position` in the
       * row's coordinates, or `row:residue` for a row without them
       *
       * @param rowName - The name of the row
       * @param residue - The residue of that row, 1-based
       */
      rowPositionLabel(rowName: string, residue: number) {
        return positionLabel(
          rowName,
          this.rowCoordinatesByRow.get(rowName),
          residue,
        )
      },

      /**
       * #method
       * the 1-based residue of a row at a position in its coordinates, which
       * is the position itself for a row without them
       *
       * @param rowName - The name of the row
       * @param position - A position in the row's coordinates
       */
      residueAtPosition(rowName: string, position: number) {
        return residueAt(this.rowCoordinatesByRow.get(rowName), position)
      },

      /**
       * #getter
       * the position ruler's ticks and widest label in the `relativeTo` row's
       * coordinates, undefined where that row has none
       */
      get coordinateRuler() {
        const { relativeTo, colWidth } = self
        const coordinates =
          relativeTo === undefined
            ? undefined
            : this.rowCoordinatesByRow.get(relativeTo)
        const residueColumns =
          relativeTo === undefined ? undefined : self.seqPosIndex(relativeTo)
        return coordinates && residueColumns
          ? coordinateRulerTicks({
              residueColumns,
              coordinates,
              colWidth,
              alignmentWidth: self.totalWidth,
              visibleCol: globalCol => this.globalColToVisibleCol(globalCol),
              measure: text =>
                self.measureText(text, self.textSize('small', rulerFontSize)),
            })
          : undefined
      },

      /**
       * #getter
       * why each ignored residue mapping is ignored, so a host can tell a
       * missing structure from a mapping made against a different alignment.
       */
      get residueMappingProblems(): ResidueMappingProblem[] {
        return self.residueMappings.flatMap(mapping =>
          mappingProblems(mapping, self.seqPosIndex(mapping.row)?.length),
        )
      },

      /**
       * #getter
       * the mappings that fit the loaded alignment. A row-level problem drops
       * the whole mapping; a malformed segment drops only that segment.
       */
      get usableResidueMappings(): ResidueMapping[] {
        return self.residueMappings.flatMap(
          mapping =>
            usableMapping(mapping, self.seqPosIndex(mapping.row)?.length) ?? [],
        )
      },

      /**
       * #getter
       * the structures with usable mappings. A row can map onto several, such
       * as an experimental entry and a predicted model.
       */
      get mappedStructures() {
        return this.usableResidueMappings.map(m => ({
          row: m.row,
          structure: m.structure,
        }))
      },

      /**
       * #method
       * The structure residue for a row residue. Returns undefined when no
       * segment covers `seqPos`, or when the row maps onto several structures
       * and `structureId` does not pick one (see `mappedStructures`).
       *
       * Positions are 1-based, like `residueMappings` and `highlights`; the
       * column helpers above are 0-based.
       *
       * @param rowName - The alignment row
       * @param seqPos - Residue of that row, 1-based
       * @param structureId - Which structure, when the row maps onto several
       */
      structureResidue(
        rowName: string,
        seqPos: number,
        structureId?: string,
      ): StructureResidue | undefined {
        const hits: StructureResidue[] = []
        for (const mapping of this.usableResidueMappings) {
          if (mapping.row !== rowName) {
            continue
          }
          if (
            structureId !== undefined &&
            mapping.structure.id !== structureId
          ) {
            continue
          }
          const segment = mapping.segments.find(
            seg => seqPos >= seg.rowStart && seqPos <= seg.rowEnd,
          )
          if (segment) {
            const position = segment.structStart + (seqPos - segment.rowStart)
            hits.push({
              structure: mapping.structure,
              position,
              observed: !inRanges(mapping.unobserved, position),
            })
          }
        }
        return hits.length === 1 ? hits[0] : undefined
      },

      /**
       * #method
       * The row residue for a structure residue; the inverse of
       * `structureResidue`, returning undefined in the same cases. `asymId`
       * picks a chain when several mappings share an entry id, as in a
       * homodimer.
       *
       * @param structureId - The structure's id, as the mapping names it
       * @param position - Residue of that structure, 1-based label_seq_id
       * @param asymId - Which chain, when the id alone is ambiguous
       */
      rowResidue(
        structureId: string,
        position: number,
        asymId?: string,
      ): RowResidue | undefined {
        const hits: RowResidue[] = []
        for (const mapping of this.usableResidueMappings) {
          if (mapping.structure.id !== structureId) {
            continue
          }
          if (
            asymId !== undefined &&
            mapping.structure.asymId !== undefined &&
            mapping.structure.asymId !== asymId
          ) {
            continue
          }
          const segment = mapping.segments.find(
            seg => position >= seg.structStart && position <= seg.structEnd,
          )
          if (segment) {
            hits.push({
              rowName: mapping.row,
              seqPos: segment.rowStart + (position - segment.structStart),
            })
          }
        }
        return hits.length === 1 ? hits[0] : undefined
      },
    }))

    .views(self => ({
      /**
       * #getter
       * the branch-length scale bar over the tree, the guide of its branch-length
       * scale: undefined in cladogram mode, with the tree off, or when the tree
       * area is too narrow for one
       */
      get treeScaleBar() {
        return self.treeDrawn
          ? scaleBarLength(
              self.pxPerBranchLength,
              self.effectiveTreeAreaWidth - self.marginLeft * 2,
            )
          : undefined
      },
      /**
       * #getter
       * the band across the top: the minimap over the alignment, the row panel
       * headers, and the tree overview stacked on the scale bar, as tall as the
       * tallest of the three
       */
      get topBandHeight() {
        return Math.max(
          self.showHorizontalScrollbar ? self.minimapHeight : 0,
          self.rowPanelsHeaderHeight,
          self.treeOverviewHeight +
            (this.treeScaleBar ? treeScaleBarHeight : 0),
        )
      },
      /**
       * #getter
       * the vertical space for alignment rows: the widget height less the
       * header, the top band and the tracks. Shared by blocksY, maxScrollY, the
       * vertical scrollbar and fitVertically.
       */
      get msaAreaHeight() {
        return (
          self.effectiveHeight -
          this.topBandHeight -
          self.headerHeight -
          this.totalTrackAreaHeight
        )
      },
      /**
       * #getter
       * total height of track area (px)
       */
      get totalTrackAreaHeight() {
        return sum(self.shownTracks.map(r => r.model.height))
      },
      /**
       * one representative annotation per accession, for the legend, the
       * filter dialog and the palettes
       */
      get annotationTypes() {
        // first occurrence wins; only name, description and segment start are
        // read from it
        const byAccession = new Map<string, Annotation>()
        for (const annot of self.allAnnotations) {
          if (!byAccession.has(annot.accession)) {
            byAccession.set(annot.accession, annot)
          }
        }
        return byAccession
      },
      /**
       * accessions hidden until the user turns them on, such as a Stockholm
       * file's #=GR lines
       */
      get defaultOffAccessions() {
        return new Set(
          self.allAnnotations.filter(a => a.defaultOff).map(a => a.accession),
        )
      },
      /**
       * #method
       */
      featureOff(accession: string) {
        return (
          self.turnedOffFeatures.get(accession) ??
          this.defaultOffAccessions.has(accession)
        )
      },
      /**
       * #getter
       * the annotations the filter dialog leaves on
       */
      get typeFilteredAnnotations() {
        return self.allAnnotations.filter(r => !this.featureOff(r.accession))
      },
      /**
       * #getter
       * the annotations drawn: those the filter dialog leaves on, less those
       * carrying a value a legend click hid
       */
      get filteredAnnotations() {
        const shown = this.typeFilteredAnnotations
        return self.activeHiddenCategories.has('features')
          ? shown.filter(r => !self.annotationHidden(r))
          : shown
      },
      /**
       * #getter
       * the features each of `alignmentMarks` draws, out of those drawn: the
       * ones passing every test of its `filter`
       */
      get markFeatures() {
        const shown = this.filteredAnnotations
        return self.alignmentMarks.map(mark =>
          markAnnotations(shown, mark.filter),
        )
      },
      /**
       * #getter
       * what `residues` asks to fill the cells, in the values
       * `setCellsFilledBy` takes: `marks` for a `fill` reading `feature`,
       * `residues` for one reading `letter`, and `none` where `color` alone is
       * written. It holds `marks` while no mark draws a feature, where
       * `cellsFilledBy` reads `residues`, so a host's toggle reads it
       */
      get requestedCellsFilledBy() {
        return requestedCellsFilledBy(self.residues, defaults.residues)
      },
      /**
       * #getter
       * what colors the alignment's cells: the residues' `fill`, the feature
       * marks covering them, or nothing. The marks take the cells while
       * `fill` reads `feature` and one draws a feature, so a file whose
       * annotations all start hidden keeps its residue colors.
       * `requestedCellsFilledBy` reads what `residues` asks for
       */
      get cellsFilledBy(): CellsFilledBy {
        const { fill } = self.resolvedResidues
        return !fill
          ? 'none'
          : fill.field === 'feature' &&
              self.actuallyShowDomains &&
              this.markFeatures.some(features => features.length > 0)
            ? 'marks'
            : 'residues'
      },
      get annotationsByRow() {
        const tips = new Set(tipNames(self.tree))
        return groupBy(this.filteredAnnotations, r =>
          annotationRowName(r.id, tips),
        )
      },
    }))
    .views(self => ({
      /**
       * #getter
       */
      get showVerticalScrollbar() {
        return overflows(self.totalHeight, self.msaAreaHeight)
      },
    }))
    .views(self => ({
      /**
       * #getter
       */
      get dataInitialized() {
        // truthiness, not `!== ''`: DataModel drops an inline document over
        // 50kb from the snapshot, so a restored session can hold `undefined`
        return (!!self.data.msa || !!self.data.tree) && !self.error
      },
      /**
       * #getter
       */
      get blocksX() {
        return calculateBlocks({
          viewportSize: self.msaAreaWidth,
          viewportPos: -self.scrollX,
          blockSize: self.blockSize,
          mapSize: self.totalWidth,
        })
      },
      /**
       * #getter
       */
      get blocksY() {
        return calculateBlocks({
          viewportSize: self.msaAreaHeight,
          viewportPos: -self.scrollY,
          blockSize: self.blockSize,
          mapSize: self.totalHeight,
        })
      },
    }))
    .views(self => ({
      /**
       * #getter
       */
      get verticalScrollbarWidth() {
        return self.showVerticalScrollbar ? 20 : 0
      },
      /**
       * #getter
       * width of the alignment canvas: the msa area less the vertical
       * scrollbar. showHorizontalScrollbar must not read it, since that feeds
       * msaAreaHeight -> showVerticalScrollbar and would form a cycle
       */
      get msaCanvasWidth() {
        return self.msaAreaWidth - this.verticalScrollbarWidth
      },
      /**
       * #getter
       * most-negative allowed scrollX, which keeps the last column in view
       */
      get maxScrollX() {
        return Math.min(-self.totalWidth + this.msaCanvasWidth, 0)
      },
      /**
       * #getter
       */
      get blocks2d() {
        return self.blocksY.flatMap(by =>
          self.blocksX.map(bx => [bx, by] as const),
        )
      },
      /**
       * #getter
       */
      get wheelZooming() {
        return self.zoomSnapshot !== undefined
      },

      /**
       * #getter
       */
      get isLoading() {
        return self.loadingMSA || self.loadingTree
      },
      /**
       * #getter
       * each 11.x or 12.x member the loaded snapshot wrote that the model
       * read into its 13.0 spelling, `{from, to}`, such as `{from:
       * "treeOrder", to: "rows.tree.order"}` or `{from:
       * "marks[0].height", to: "marks[0].mark.height"}`. The viewer adds no
       * notice for one, so a host that tells its users reads this. A member
       * written beside its 13.0 spelling is left out, and `dataWarnings`
       * names it
       */
      get liftedSpellings() {
        return self.snapshotInput?.lifted ?? []
      },
      /**
       * #getter
       * a line for each top-level key the loaded snapshot wrote that no
       * property of the view, its host's composed ones included, reads
       */
      get unreadSnapshotKeys() {
        const properties = new Set(
          Object.keys(getPropertyMembers(self).properties),
        )
        return (self.snapshotInput?.keys ?? []).flatMap(key =>
          !properties.has(key)
            ? [`${key} is no property of the view, so nothing reads it`]
            : [],
        )
      },
      /**
       * #getter
       * a note on each `tracks` key no track of the view has that is neither
       * a built-in track's id, which the data may or may not make, nor a
       * `columnTracks` id
       */
      get unknownTrackWarnings() {
        const ids = new Set(self.trackSources.map(t => t.id))
        const known = new Set([...ids, ...builtInTrackIds])
        const listed =
          ids.size > 0 ? `; the tracks are ${[...ids].join(', ')}` : ''
        return [...self.tracks.keys()]
          .filter(id => !known.has(id))
          .map(
            id =>
              `tracks.${id} names no track of this view, so nothing reads it${listed}`,
          )
      },
      /**
       * #getter
       * a note on each `columnTracks` record whose `id` another track of the
       * view has: an earlier record, or a track the viewer or the alignment
       * file makes
       */
      get sharedTrackIdWarnings() {
        const { columnTracks, trackSources } = self
        const given = new Set<{ id: string }>(columnTracks)
        const others = new Map(
          trackSources
            .filter(track => !given.has(track))
            .map(({ id, name }) => [id, `the view's ${name} track`]),
        )
        return columnTracks.flatMap(({ id }, i) => {
          const other = others.get(id)
          others.set(id, other ?? `columnTracks[${i}]`)
          return other === undefined
            ? []
            : [
                `columnTracks[${i}] has the id "${id}" of ${other}, and a track's values, height and visibility are read by its id, so give it another`,
              ]
        })
      },
      /**
       * #getter
       * each `overlap` mark drawn after a `pile` mark, with the number of rows
       * both draw a feature in. Reads no cell size, so a zoom counts nothing
       * again
       */
      get marksOverPiles(): {
        over: AlignmentMark
        piled: AlignmentMark
        rows: number
      }[] {
        const { alignmentMarks: marks, markFeatures } = self
        const pairs = marks.flatMap((over, k) =>
          over.position === 'overlap'
            ? marks.flatMap((piled, i) =>
                i < k && piled.position === 'pile'
                  ? [{ over, k, piled, i }]
                  : [],
              )
            : [],
        )
        if (pairs.length === 0) {
          return []
        }
        const tips = new Set(self.treeTips.names)
        return pairs.flatMap(({ over, k, piled, i }) => {
          const below = rowsAnnotated(markFeatures[k]!, tips)
          const rows = [...rowsAnnotated(markFeatures[i]!, tips)].filter(row =>
            below.has(row),
          ).length
          return rows > 0 ? [{ over, piled, rows }] : []
        })
      },
      /**
       * #getter
       * a note on each mark with `position: "overlap"` drawn as tall as the
       * row after a mark with `position: "pile"`, in the rows where both
       * draw a feature: its spans cover the sub-rows
       */
      get hiddenMarkWarnings(): string[] {
        const pairs = self.actuallyShowDomains ? this.marksOverPiles : []
        if (pairs.length === 0) {
          return noWarnings
        }
        const underline = self.cellsFilledBy !== 'marks' && self.showMsaLetters
        return pairs
          .filter(
            ({ over }) =>
              !markSpanHeight(over.height, {
                rowHeight: self.rowHeight,
                underline,
              }).bar,
          )
          .map(
            ({ over, piled, rows }) =>
              `marks[${over.index}] draws as tall as the row over the sub-rows of marks[${piled.index}] in ${rows} ${rows === 1 ? 'row' : 'rows'} and hides them; give marks[${over.index}] a height or position "pile"`,
          )
      },
      /**
       * #getter
       * a note on a GFF none of whose features names a row of the alignment
       */
      get unmatchedAnnotationWarnings(): string[] {
        const { annotations, dataInitialized } = self
        const tips =
          dataInitialized && annotations.length > 0
            ? new Set(self.treeTips.names)
            : undefined
        return tips &&
          !annotations.some(a => tips.has(annotationRowName(a.id, tips)))
          ? [
              `0 of ${annotations.length} annotations name a row in this alignment`,
            ]
          : noWarnings
      },
      /**
       * #getter
       * a note on the sequences of the file left out because an earlier one has
       * their name, which for FASTA is the first word after the `>`
       */
      get repeatedRowWarnings(): string[] {
        const repeated = self.MSA?.repeatedNames
        const names = [...(repeated?.keys() ?? [])]
        const dropped = sum([...(repeated?.values() ?? [])])
        return dropped > 0
          ? [
              `${dropped} ${dropped === 1 ? 'sequence repeats' : 'sequences repeat'} the name of an earlier one and ${dropped === 1 ? 'is' : 'are'} not drawn: ${firstNames(names)}; in a FASTA file, a name ends at the first space`,
            ]
          : noWarnings
      },
      /**
       * #getter
       * notes on a tree and an alignment whose names differ: the tips naming no
       * row, which draw no sequence, and the rows the tree lacks, which are not
       * drawn
       */
      get treeMatchWarnings(): string[] {
        const names = self.MSA?.getNames() ?? []
        if (self.noTree || names.length === 0) {
          return noWarnings
        }
        const tips = new Set(self.treeTips.names)
        // only some parsers look a row up by its name with colons as underscores
        const tipOf = (name: string) => {
          const tip = annotationRowName(name, tips)
          return self.MSA?.getRow(tip) ? tip : name
        }
        const rows = new Set(names.map(tipOf))
        const blank = [...tips].filter(name => !rows.has(name)).toSorted()
        const undrawn = names.filter(name => !tips.has(tipOf(name)))
        return [
          ...(blank.length > 0
            ? [
                `${blank.length} of ${tips.size} tree tips name no row of the alignment and draw no sequence: ${firstNames(blank)}`,
              ]
            : []),
          ...(undrawn.length > 0
            ? [
                `${undrawn.length} of ${names.length} rows of the alignment are not in the tree and are not drawn: ${firstNames(undrawn)}`,
              ]
            : []),
        ]
      },
      /**
       * #getter
       * warnings that follow from the loaded data and clear when it changes. A
       * GFF whose first column names rows of some other alignment parses
       * without error and draws nothing, and a tree whose names are not the
       * alignment's leaves rows out. A top-level snapshot key no property
       * reads, and a member of the `labels`, `branches`, `nodes` or top-level
       * `encoding` part, of `rows.color`, or of a `rowPanels`, `columnTracks`
       * or `clades` record the viewer does not read, are listed too, a
       * retired one under its 13.0 spelling, as are a mark drawn as tall as the
       * row over another mark's sub-rows (`hiddenMarkWarnings`) and a
       * `columnTracks` id another track has (`sharedTrackIdWarnings`)
       */
      get dataWarnings(): string[] {
        return [
          ...this.unmatchedAnnotationWarnings,
          ...(self.dataInitialized
            ? [
                ...this.repeatedRowWarnings,
                ...this.treeMatchWarnings,
                ...this.rowsWarnings,
                ...panelFilterWarnings(self.rowPanels),
                ...this.unknownTrackWarnings,
                ...this.sharedTrackIdWarnings,
              ]
            : []),
          ...this.unreadSnapshotKeys,
          ...this.hiddenMarkWarnings,
          ...(self.snapshotInput?.notes ?? []),
          ...partWarnings({
            labels: self.labels,
            rows: self.rows,
            branches: self.branches,
            nodes: self.nodes,
            encoding: self.encoding,
            residues: self.residues,
            facet: self.facet,
            overview: self.overview,
            legend: self.legend,
          }),
          ...residueFieldWarnings(self.residues),
          ...residueSchemeWarnings(self.residues),
          ...rowsShapeNotes(self.rows),
          ...rowPanelWarnings(self.rowPanels),
          ...columnTrackWarnings(self.columnTracks),
          ...cladeWarnings(self.clades),
        ]
      },
      /**
       * #getter
       * what `rows` and `facet` ask for and the view does not draw: a filter
       * test that does not read, a member it leaves out or an `equal` beside
       * `oneOf` (`predicateNotices`), a filter keeping
       * no row, a row name in `rows.sort` that names no row, field keys in
       * `rows.sort` under a tree, an unknown `rows.tree.order`, and facet
       * bands that are not clades of the tree
       */
      get rowsWarnings(): string[] {
        const rows = self.rowAxis
        const notClades = self.facetBandsNotClades
        const tips = new Set(self.treeTips.names)
        const unknownRows = leadRows(rows.sort).filter(name => !tips.has(name))
        const order = rows.tree?.order
        return [
          ...self.unreadRowFilters.map(
            ({ index, problem }) =>
              `rows.filter[${index}] is left out: ${problem}`,
          ),
          ...(rows.filter ?? []).flatMap((filter, index) =>
            predicateNotices(filter).map(
              notice => `rows.filter[${index}]: ${notice}`,
            ),
          ),
          ...(rows.filter?.length && !self.filteredTree
            ? [
                `rows.filter keeps none of the ${tips.size} rows, so every row is shown`,
              ]
            : []),
          ...(unknownRows.length > 0
            ? [
                `rows.sort names ${unknownRows.length} rows the alignment does not have: ${firstNames(unknownRows)}`,
              ]
            : []),
          ...(sortKeys(rows.sort).length > 0 && !self.noTree
            ? [
                'The tree sets the row order, so the field keys of rows.sort are not applied',
              ]
            : []),
          ...(order !== undefined && !treeOrders.some(o => o === order)
            ? [
                `rows.tree.order "${order}" is not one of ${treeOrders.join(', ')}, so the tree keeps the file's order`,
              ]
            : []),
          ...(notClades.length > 0
            ? [
                `${notClades.length} of ${self.facetClades.length} facet bands are not clades of the tree and draw no label: ${firstNames(notClades)}`,
              ]
            : []),
        ]
      },
      /**
       * #getter
       * the load warnings and the undismissed data warnings, for the header
       */
      get warnings(): string[] {
        return [
          ...self.loadWarnings,
          ...this.dataWarnings.filter(w => !self.dismissedWarnings.includes(w)),
        ]
      },
      /**
       * #getter
       * most-negative allowed scrollY, which keeps the last row in view
       */
      get maxScrollY() {
        return Math.min(-self.totalHeight + self.msaAreaHeight, 0)
      },
      /**
       * #getter
       * axis a wheel zoom scales, for ctrl+wheel as much as for scroll-zoom:
       * `scrollZoom`'s, and `both` while it is off
       */
      get wheelZoomAxis(): ScrollZoomAxis {
        return self.scrollZoom === false ? 'both' : self.scrollZoom
      },
    }))
    .actions(self => ({
      /**
       * #action
       * draw or leave out the residue letters, `residues.letters.show`
       */
      setLettersShown(show: boolean) {
        self.setResidues({ ...self.residues, letters: { show } })
      },

      /**
       * #action
       */
      clearWarnings() {
        self.loadWarnings = []
        self.dismissedWarnings = self.dataWarnings
      },

      /**
       * #action
       * scroll on a plain wheel, `false`, or zoom the axis named
       */
      setScrollZoom(arg: ScrollZoom) {
        self.scrollZoom = arg
      },

      /**
       * #action
       * set hovered tree node and its descendants
       */
      setHoveredTreeNode(nodeId?: string) {
        // called on every tree mousemove; `find` walks the whole hierarchy and a
        // new object redraws the tree and MSA overlays
        if (nodeId === self.hoveredTreeNode?.nodeId) {
          return
        }
        if (!nodeId) {
          self.hoveredTreeNode = undefined
          return
        }
        const node = find(self.hierarchy, n => n.data.id === nodeId)
        self.hoveredTreeNode = node
          ? {
              nodeId,
              descendantNames: leaves(node).map(leaf => leaf.data.name),
            }
          : undefined
      },

      /**
       * #action
       * Calculate a neighbor joining tree from the current MSA, on BLOSUM62
       * distances for a protein alignment and Jukes-Cantor distances for a DNA
       * or RNA one. Throws above `maxNeighborJoiningRows`: the join loop is
       * cubic and runs on the main thread, and 800 rows freeze the tab for ten
       * seconds with no cancel.
       */
      calculateNeighborJoiningTreeFromMSA() {
        // every sequence, including rows in collapsed clades
        const rows = [...self.rowMap]
        if (rows.length < 2) {
          throw new Error('Need at least 2 sequences to build a tree')
        }
        if (rows.length > maxNeighborJoiningRows) {
          throw new Error(
            `Neighbor joining here is capped at ${maxNeighborJoiningRows} sequences and this alignment has ${rows.length}. Build the tree with FastTree or IQ-TREE and open it alongside the alignment: https://gmod.org/JBrowseMSA/tutorials/protein_family`,
          )
        }
        this.replaceTree(calculateNeighborJoiningTree(rows, self.sequenceType))
      },

      /**
       * #action
       * root the tree on the branch above the given node. The node's tips are
       * a split of the unrooted tree, and the side of it that is a clade in
       * the tree as written stands for it as an outgroup, by its first and
       * last tip, so the root survives the path ids changing under it
       */
      rerootAt(nodeId: string) {
        const shown = find(self.treeHierarchy, n => n.data.id === nodeId)
        if (!shown?.parent) {
          return
        }
        const node = outgroupNode(
          hierarchy(self.inputTree, d => d.children),
          leaves(shown).map(n => n.data.name),
        )
        if (node) {
          const tips = leaves(node)
          self.setTreeRoot({
            outgroup: [
              ...new Set([tips[0]!.data.name, tips.at(-1)!.data.name]),
            ],
          })
        }
      },

      /**
       * #action
       * bring back every row hidden through its tip, leaving the collapsed
       * clades collapsed
       */
      showHiddenRows() {
        const tips = new Set(self.hiddenTipIds)
        self.collapsed.replace(self.collapsed.filter(id => !tips.has(id)))
      },

      /**
       * #action
       * apply each clade's `op` (`collapse`, `focus` or `rotate`) to the node
       * state. An op that resolves to no node, as against the flat stub
       * before a tree loads, leaves the ops to seed again
       */
      seedCladeOps() {
        const { resolvedClades } = self
        self.cladesSeeded = resolvedClades.some(c => c.op !== undefined)
        for (const { op, nodeId } of resolvedClades) {
          if (nodeId !== undefined) {
            if (op === 'collapse' && !self.collapsed.includes(nodeId)) {
              self.collapsed.push(nodeId)
            } else if (op === 'focus') {
              self.showOnly = nodeId
            } else if (op === 'rotate' && !self.rotated.includes(nodeId)) {
              self.rotated.push(nodeId)
            }
          }
        }
      },

      /**
       * #action
       * swap in a different tree over the same alignment, clearing the node
       * state (`clearNodeState`) and the tree's filehandle
       */
      replaceTree(newick: string) {
        transaction(() => {
          self.clearNodeState()
          self.setTree(newick)
        })
      },

      /**
       * #action
       * restore the default column width and row height
       */
      resetZoom() {
        self.setColWidth(homeColWidth)
        self.setRowHeight(homeRowHeight)
      },
      /**
       * #action
       * zoom by `scaleFactor` about the center of the alignment area
       */
      zoomAtCenter(scaleFactor: number, axis: ScrollZoomAxis = 'both') {
        this.zoomToPos(
          scaleFactor,
          self.msaCanvasWidth / 2,
          self.msaAreaHeight / 2,
          axis,
        )
      },
      /**
       * #action
       */
      zoomIn() {
        this.zoomAtCenter(1.5)
      },
      /**
       * #action
       */
      zoomOut() {
        this.zoomAtCenter(0.75)
      },
      /**
       * #action
       * Smoothly zoom by a continuous scaleFactor. The column under the cursor
       * (offsetX/offsetY, px relative to the MSA area) stays anchored
       * horizontally. Vertically the anchor is biased toward y=0 when the
       * alignment nearly fits the viewport, fading to cursor-anchoring as the
       * alignment grows taller than the viewport.
       * Drives wheel/trackpad-pinch zoom. `axis` holds one cell dimension
       * fixed; the held axis still re-anchors its scroll offset, since the
       * other one can change how much of the alignment fits.
       */
      zoomToPos(
        scaleFactor: number,
        offsetX: number,
        offsetY: number,
        axis: ScrollZoomAxis = 'both',
      ) {
        transaction(() => {
          const colInView = (-self.scrollX + offsetX) / self.colWidth
          const rowInView = (-self.scrollY + offsetY) / self.rowHeight
          // zooming both axes, an axis holds at the default only while the
          // other sits there too, or one would hold while the other grows
          const canHold =
            axis !== 'both' ||
            (self.colWidth === homeColWidth && self.rowHeight === homeRowHeight)
          if (axis !== 'vertical') {
            const { value, held } = detentZoom(
              self.colWidth,
              scaleFactor,
              homeColWidth,
              self.zoomHeld.col,
              minColWidth,
              canHold,
            )
            self.colWidth = value
            self.zoomHeld = { ...self.zoomHeld, col: held }
          }
          if (axis !== 'horizontal') {
            const { value, held } = detentZoom(
              self.rowHeight,
              scaleFactor,
              homeRowHeight,
              self.zoomHeld.row,
              minRowHeight,
              canHold,
            )
            self.rowHeight = value
            self.zoomHeld = { ...self.zoomHeld, row: held }
          }
          self.scrollX = clamp(
            offsetX - colInView * self.colWidth,
            self.maxScrollX,
            0,
          )

          const anchoredScrollY = offsetY - rowInView * self.rowHeight
          // -maxScrollY is the overflow past the viewport, 0 when it fits
          const overflow = Math.max(0, -self.maxScrollY)
          const visibleHeight = self.totalHeight - overflow
          const topBias =
            visibleHeight > 0 ? clamp(1 - overflow / visibleHeight, 0, 1) : 1
          self.scrollY = clamp(
            anchoredScrollY * (1 - topBias),
            self.maxScrollY,
            0,
          )
        })
      },
      /**
       * #action
       * zoomToPos for one wheel or pinch frame. The alignment keeps the blocks
       * it drew at the start of the gesture, scaled, and redraws them only once
       * they stop covering the viewport; endWheelZoom redraws them sharp
       */
      wheelZoomToPos(scaleFactor: number, offsetX: number, offsetY: number) {
        self.zoomSnapshot ??= takeZoomSnapshot(self, false)
        this.zoomToPos(scaleFactor, offsetX, offsetY, self.wheelZoomAxis)
        if (!zoomSnapshotCovers(self, self.zoomSnapshot)) {
          self.zoomSnapshot = takeZoomSnapshot(self, true)
        }
      },
      /**
       * #action
       */
      endWheelZoom() {
        self.zoomSnapshot = undefined
      },
      /**
       * #action
       */
      doScrollY(deltaY: number) {
        this.setScrollY(self.scrollY + deltaY)
      },

      /**
       * #action
       * set scroll Y-offset (px), clamped to keep the alignment in view
       */
      setScrollY(n: number) {
        self.scrollY = clamp(n, self.maxScrollY, 0)
      },

      /**
       * #action
       * Set the overlay annotations (an empty list clears them). InterProScan,
       * GFF, user uploads and NCBI CDD all arrive here as Annotation[].
       *
       * Leaves `showDomains` alone, because a restored snapshot reloads its
       * GFF and must keep a hidden overlay hidden.
       */
      setAnnotations(annotations: Annotation[]) {
        self.annotations = annotations
      },

      /**
       * #action
       * parse GFF3, or an InterProScan JSON response, into the annotations
       */
      applyGFFText(gffText: string) {
        this.setAnnotations(
          gffToAnnotations(parseGFF(annotationTextToGFF(gffText))),
        )
      },

      /**
       * #action
       */
      doScrollX(deltaX: number) {
        this.setScrollX(self.scrollX + deltaX)
      },

      /**
       * #action
       */
      setScrollX(n: number) {
        self.scrollX = clamp(n, self.maxScrollX, 0)
      },

      /**
       * #action
       */
      setColumnTracks(tracks: ColumnTrackSpec[]) {
        self.columnTracks.replace(tracks)
      },
      /**
       * #action
       * replace the row table, which the model keeps as the JSON string
       * `data.treeMetadata` (see docs/layers.md)
       */
      setRowData(rowData: RowDataInput) {
        self.setTreeMetadata(JSON.stringify(rowData))
      },
      /**
       * #action
       * replace the tip labels' `show`, `align` and `encoding`
       */
      setLabels(labels?: Labels) {
        self.labels = labels
      },
      /**
       * #action
       * replace the tree edges' `show`, `lengths` and `encoding`
       */
      setBranches(branches?: Branches) {
        self.branches = branches
      },
      /**
       * #action
       * draw or hide the tree's edges, `branches.show`
       */
      setBranchesShown(show: boolean) {
        self.branches = branchesWith(self.branches, show, self.branchLengths)
      },
      /**
       * #action
       * lay the edges out by their branch lengths, or draw a cladogram,
       * `branches.lengths`
       */
      setBranchLengths(lengths: boolean) {
        self.branches = branchesWith(self.branches, self.branchesShown, lengths)
      },
      /**
       * #action
       * draw or hide the tip labels, `labels.show`
       */
      setLabelsShown(show: boolean) {
        self.labels = labelsWith(
          self.labels,
          show,
          self.labelsAlign,
          hostLabelsAlign,
        )
      },
      /**
       * #action
       * align the tip labels to `left` or `right`, `labels.align`
       */
      setLabelsAlign(align: LabelAlign) {
        self.labels = labelsWith(
          self.labels,
          self.labelsShown,
          align,
          hostLabelsAlign,
        )
      },
      /**
       * #action
       * replace the internal nodes' `show`, `labels` and `encoding`
       */
      setNodes(nodes?: Nodes) {
        self.nodes = nodes
      },
      /**
       * #action
       * draw or hide the bubble on each internal node, `nodes.show`
       */
      setNodesShown(show: boolean) {
        self.nodes = nodesWith(self.nodes, show, self.nodeLabelsShown)
      },
      /**
       * #action
       * draw or hide the label the Newick file gives each internal node,
       * `nodes.labels.show`
       */
      setNodeLabelsShown(show: boolean) {
        self.nodes = nodesWith(self.nodes, self.nodesShown, show)
      },
      /**
       * #action
       * replace what every feature mark, features panel and features track
       * reads where it names none
       */
      setEncoding(encoding?: FeatureEncodingSpec) {
        self.encoding = encoding
      },
      /**
       * #action
       * replace the panels drawn between the tree and the alignment
       */
      setRowPanels(panels: RowPanelSpec[]) {
        self.rowPanels.replace(panels)
      },
      /**
       * #action
       * band the rows by a `rowData` field, `{field, sort?}` or the field
       * name alone, or unset the bands
       */
      setFacet(facet?: FacetSpec) {
        self.facet = facetOf(facet)
      },
      /**
       * #action
       * replace the feature marks the alignment panel draws, or unset them,
       * which draws one mark over every feature
       */
      setMarks(marks?: AlignmentMarkSpec[]) {
        self.marks = marks
      },
      /**
       * #action
       * replace the alignment<->structure correspondence (see docs/layers.md)
       */
      setResidueMappings(mappings: ResidueMapping[]) {
        self.residueMappings.replace(mappings)
      },
      /**
       * #action
       * replace the coordinate systems the rows are numbered in (see
       * docs/layers.md)
       */
      setRowCoordinates(records: RowCoordinates[]) {
        self.rowCoordinates.replace(records)
      },
      /**
       * #action
       */
      toggleTrack(id: string) {
        this.setTracksShown([id], !trackShown(self.tracks, id))
      },
      /**
       * #action
       * show or hide several tracks at once, as the track selector's Show all
       * and Hide all do. A choice matching the track's default is dropped, so
       * it stays out of the shared URL
       */
      setTracksShown(ids: string[], shown: boolean) {
        for (const id of ids) {
          writeTrack(self.tracks, id, {
            show: startsShown(id) === shown ? undefined : shown,
          })
        }
      },
      /**
       * #action
       */
      setStatus(status?: { msg: string; onCancel?: () => void }) {
        self.status = status
      },
    }))
    .views(self => ({
      /**
       * #getter
       * the visible column a click pinned, undefined while that column is
       * hidden
       */
      get mouseClickCol() {
        const { clickedGlobalCol } = self
        return clickedGlobalCol === undefined
          ? undefined
          : self.globalColToVisibleCol(clickedGlobalCol)
      },
      /**
       * #getter
       * the index of the row a click pinned, undefined while that row is not
       * drawn
       */
      get mouseClickRow() {
        const { clickedRowId } = self
        const index =
          clickedRowId === undefined
            ? -1
            : self.leaves.findIndex(leaf => leaf.data.id === clickedRowId)
        return index === -1 ? undefined : index
      },
    }))
    .actions(self => ({
      /**
       * #action
       * pin the cell at a visible column and row index. It stays on that
       * residue as columns are hidden and rows are sorted or collapsed
       */
      setMouseClickPos(col?: number, row?: number) {
        self.clickedGlobalCol =
          col === undefined ? undefined : self.visibleColToGlobalCol(col)
        self.clickedRowId =
          row === undefined ? undefined : self.leaves[row]?.data.id
      },
    }))
    .views(self => ({
      /**
       * #method
       * the cell at a visible column and row index, in the coordinates a host
       * writes highlights in. On a gap `residue` is undefined and `letter` is
       * the gap character
       */
      cellAt(visibleCol: number, rowIndex?: number): Cell {
        const column = self.visibleColToGlobalCol(visibleCol)
        const leaf = rowIndex === undefined ? undefined : self.leaves[rowIndex]
        const row = leaf?.data.name
        const blank = !!leaf && !self.drawsNamedRow(leaf)
        return row === undefined
          ? { column: column + 1 }
          : {
              column: column + 1,
              row,
              residue: blank
                ? undefined
                : self.visibleColToSeqPosOneBased(row, visibleCol),
              letter: blank ? undefined : self.rowSequence(row)?.[column],
            }
      },
      /**
       * #getter
       * the cell under the pointer. Public API: MSAViewer's onCellHover
       * reports it.
       */
      get hoveredCell() {
        const { mouseCol, mouseRow } = self
        return mouseCol === undefined
          ? undefined
          : this.cellAt(mouseCol, mouseRow)
      },
      /**
       * #getter
       * the cell a click pinned. Public API: MSAViewer's onCellClick reports it.
       */
      get clickedCell() {
        const { mouseClickCol, mouseClickRow } = self
        return mouseClickCol === undefined
          ? undefined
          : this.cellAt(mouseClickCol, mouseClickRow)
      },
      /**
       * #getter
       * the columns on screen. Public API: MSAViewer's onViewportChange reports
       * it.
       */
      get viewport(): Viewport | undefined {
        const { scrollX, colWidth, numColumns, viewInitialized } = self
        if (numColumns === 0 || !viewInitialized) {
          return undefined
        }
        const { xStart, xEnd } = visibleColRange({
          offsetX: -scrollX,
          blockWidth: self.msaCanvasWidth,
          colWidth,
        })
        const last = Math.max(0, Math.min(xEnd, numColumns) - 1)
        return {
          startColumn: self.visibleColToGlobalCol(Math.min(xStart, last)) + 1,
          endColumn: self.visibleColToGlobalCol(last) + 1,
        }
      },
      /**
       * #getter
       * ordinal segment types (exons etc.), ordered by sequence position so
       * exon-1..exon-14 run left-to-right; colored by alternating shade and
       * labeled by number, with no legend row
       */
      get segmentDomainTypes() {
        return [...self.annotationTypes.values()]
          .filter(d => segmentFeatureTypes.has(d.featureType ?? ''))
          .toSorted((a, b) => a.start - b.start)
      },

      /**
       * #getter
       * the legend items of the accession palette, for the overlay and a
       * features panel that names no color scale
       */
      get domainLegendItems(): LegendItem[] {
        return this.categoricalDomainTypes
          .filter(
            d =>
              !self.featureOff(d.accession) ||
              self.turnedOffFeatures.get(d.accession) === true,
          )
          .toSorted((a, b) => a.start - b.start)
          .map(d => ({
            value: d.accession,
            label: d.name,
            color: d.color ?? this.fillPalette[d.accession]!,
            ...(self.featureOff(d.accession) ? { hidden: true } : {}),
          }))
      },
      /**
       * #method
       * the rows of `domainLegendItems` for the accessions a feature passing
       * one of `filters` carries: every one where a filter is undefined
       */
      domainLegendItemsPassing(
        filters: (FeatureFilter[] | undefined)[],
      ): LegendItem[] {
        const items = this.domainLegendItems
        const drawn = filters.includes(undefined)
          ? undefined
          : new Set(
              self.allAnnotations
                .filter(a => filters.some(f => !!f && featurePasses(a, f)))
                .map(a => a.accession),
            )
        return drawn
          ? items.filter(
              item => item.value !== undefined && drawn.has(item.value),
            )
          : items
      },
      /**
       * #getter
       * the rows of `domainLegendItems` for the accessions an alignment mark
       * naming no color draws: every one while such a mark has no filter
       */
      get markDomainLegendItems(): LegendItem[] {
        return this.domainLegendItemsPassing(
          self.alignmentMarks
            .filter(mark => mark.encoding?.color === undefined)
            .map(mark => mark.filter),
        )
      },
      /**
       * #getter
       * categorical feature types (InterPro domains and the like) that each get
       * their own color and a legend entry
       */
      get categoricalDomainTypes() {
        return [...self.annotationTypes.values()].filter(
          d => !segmentFeatureTypes.has(d.featureType ?? ''),
        )
      },
      /**
       * #getter
       * accession -> fill: segments alternate two shades, a domain takes a
       * mid-light color and a site a dark one, so a site's residues stand out on
       * the domain around them
       */
      get fillPalette() {
        const segments = Object.fromEntries(
          this.segmentDomainTypes.map((d, i) => [
            d.accession,
            segmentShades[i % segmentShades.length]!,
          ]),
        )
        const accessions = (site: boolean) =>
          this.categoricalDomainTypes
            .filter(d => isSiteType(d.featureType) === site)
            .map(d => d.accession)
        return {
          ...segments,
          ...createPaletteMap(accessions(false), domainFills, 75),
          ...createPaletteMap(accessions(true), siteFills, 40),
        }
      },
      /**
       * #getter
       * the scale the top-level `encoding.color` reads the feature table
       * through, undefined where it names no field, which leaves each span
       * its `{value}` or the color its accession takes in `fillPalette`
       */
      get featureColorScale() {
        return this.partColorScale(self.encoding?.color, 'features')
      },

      /**
       * #getter
       * the fill and outline of every feature's span: its own GFF `color=`
       * first, then the top-level `encoding.color`, then the accession
       * palette. Computed once per change of the features, the encoding or
       * the palette
       */
      get featureColors(): Map<Annotation, { fill: string; stroke: string }> {
        const constant = constantColor(self.encoding?.color)
        return featureColorMap(
          self.filteredAnnotations,
          this.featureColorScale,
          annotation => constant ?? this.fillPalette[annotation.accession]!,
        )
      },

      /**
       * #getter
       * the text the top-level `encoding.text` draws inside each span,
       * undefined where it is unset. A data channel, so it draws whether or
       * not the residue letters do
       */
      get featureLabels(): Map<Annotation, string> | undefined {
        const text = self.encoding?.text
        return text
          ? featureLabelMap(self.filteredAnnotations, text.field)
          : undefined
      },

      /**
       * #getter
       * accession -> number drawn on each segment band: the trailing number of
       * the feature name ("exon-3" -> "3"), else its 1-based position
       */
      get segmentLabels() {
        return new Map(
          this.segmentDomainTypes.map((d, i) => {
            const m = /(\d+)\s*$/.exec(d.name)
            return [d.accession, m ? m[1]! : `${i + 1}`]
          }),
        )
      },

      /**
       * #getter
       * the domain types currently drawn on the alignment (filtered-on), shared
       * by the on-screen legend and the SVG export legend: the categorical types
       * ordered by sequence position. Ordinal segments (exons) are numbered on
       * the band instead
       */
      get visibleDomainTypes() {
        return this.categoricalDomainTypes
          .filter(d => !self.featureOff(d.accession))
          .toSorted((a, b) => a.start - b.start)
      },

      /**
       * #getter
       * the color keys drawn for this view, one section per scale, shared by
       * the on-screen legend overlay and the SVG export's reserved column. The
       * domain overlay produces the first, listing the top-level
       * `encoding.color` scale where it names a field, else the domain key
       * over every accession a mark or a features panel naming no fill draws.
       * Every scale the `labels`, `rows`, `branches` or `nodes` color, a row
       * panel or a shown column track reads produces one more, keyed by its
       * declaration, so two parts or two
       * rect panels declaring one scale list it once, and rect panels
       * over eight fields naming one `legend.title` list one legend between
       * them. A section's note is the first of its records' `scaleProblems`,
       * else the scale's own note. A `{value, name}` a drawn record paints
       * through lists one row of its color under `name`, in a section titled
       * by `legend.title` or else the panel's or track's `name`; records
       * under one title share the section, and a click on the row hides
       * nothing.
       */
      get legends(): LegendSection[] {
        const { featureColorScale, scaleProblemNotes, categoryFields } = this
        const inheritedConstant = constantColor(self.encoding?.color)
        const { hiddenCategories } = self
        const byKey = new Map<string, LegendSection>()
        const ids = new Set<string>()
        // the accession palette keys on no field, so it takes a key of its own
        const add = (
          key: string | undefined,
          title: string | undefined,
          items: LegendItem[],
          note?: string,
          overlay = false,
        ) => {
          const k = key ?? 'domains'
          const listed = byKey.get(k)
          if (listed && key === undefined) {
            const values = new Set(
              [...listed.items, ...items].map(item => item.value),
            )
            byKey.set(k, {
              ...listed,
              items: this.domainLegendItems.filter(item =>
                values.has(item.value),
              ),
            })
          }
          if (items.length > 0 && !byKey.has(k)) {
            const base =
              overlay || key === undefined ? 'domains' : `rowData-${title}`
            let id = base
            for (let n = 2; ids.has(id); n++) {
              id = `${base}-${n}`
            }
            ids.add(id)
            const problem =
              key === undefined ? undefined : scaleProblemNotes.get(key)
            const fields =
              key === undefined ? undefined : categoryFields.get(key)
            const hides: LegendHides | undefined =
              key === undefined
                ? { kind: 'featureType' }
                : fields
                  ? { kind: 'category', fields }
                  : undefined
            byKey.set(k, {
              id,
              title: title ?? 'Domains',
              ...((problem ?? note) ? { note: problem ?? note } : {}),
              items: fields
                ? items.map(item =>
                    item.value &&
                    categoryHiddenIn(hiddenCategories, fields, item.value)
                      ? { ...item, hidden: true }
                      : item,
                  )
                : items,
              ...(hides ? { hides } : {}),
            })
          }
        }
        const addNamed = (named: NamedColor | undefined) => {
          if (named) {
            const listed = byKey.get(named.key)
            if (!listed) {
              add(named.key, named.title ?? '', [named.item])
            } else if (
              !listed.items.some(
                item =>
                  item.label === named.item.label &&
                  item.color === named.item.color,
              )
            ) {
              byKey.set(named.key, {
                ...listed,
                items: [...listed.items, named.item],
              })
            }
          }
        }
        const featureNamedColor = (
          own: ColorSpec | undefined,
          recordName?: string,
        ) =>
          own ? namedColor(own, recordName) : namedColor(self.encoding?.color)
        // each alignment mark lists its own scale, or the domain key where it
        // names no fill; with no columns the marks draw nothing, and a
        // features panel taking the same colors lists them instead
        if (self.actuallyShowDomains && self.numColumns > 0) {
          for (const mark of self.alignmentMarks) {
            const written = mark.encoding?.color
            const fill = fieldChannel(written)
            if (fill) {
              const scale = this.scaleOf(fill, 'features')
              add(scale.key, scale.title, scale.items, scale.note)
            } else if (
              written === undefined &&
              inheritedConstant === undefined
            ) {
              add(
                featureColorScale?.key,
                featureColorScale?.title,
                featureColorScale
                  ? featureColorScale.items
                  : this.markDomainLegendItems,
                featureColorScale?.note,
                true,
              )
            }
            addNamed(featureNamedColor(written))
          }
        }
        for (const scale of [
          this.labelColorScale,
          this.rowColorScale,
          this.branchColorScale,
          this.nodeColorScale,
        ]) {
          if (scale) {
            add(scale.key, scale.title, scale.items, scale.note)
          }
        }
        for (const color of [
          self.labels?.encoding?.color,
          self.rowColor,
          self.branches?.encoding?.color,
          self.nodes?.encoding?.color,
        ]) {
          addNamed(namedColor(color))
        }
        const { rowPanelScales } = this
        for (const [i, { panel }] of self.drawnRowPanels.entries()) {
          const scale = rowPanelScales[i]!
          add(
            scale.legendKey,
            scale.legendTitle,
            scale.legend,
            scale.legendNote,
          )
          if (panel.mark === 'features') {
            addNamed(featureNamedColor(panel.encoding?.color, panel.name))
          }
        }
        for (const [id, { scale }] of [
          ...this.featureTrackScales,
          ...this.columnTrackColors,
        ]) {
          if (scale && trackShown(self.tracks, id)) {
            add(scale.key, scale.title, scale.items, scale.note)
          }
        }
        for (const track of self.columnTracks) {
          if (trackShown(self.tracks, track.id)) {
            const own = track.encoding?.color
            addNamed(
              track.mark === 'features'
                ? featureNamedColor(own, track.name)
                : namedColor(own, track.name),
            )
          }
        }
        return [...byKey.values()]
      },

      /**
       * #getter
       * the fields each ordinal or identity scale reads, keyed by
       * declaration as `resolvedScales` is: a click on a row of its legend
       * hides that value in every one of them
       */
      get categoryFields() {
        const fields = new Map<string, string[]>()
        for (const { channel, table } of self.colorRecords) {
          if (isCategorical(this.scaleOf(channel, table).kind)) {
            const key = declarationKey({
              spec: channel,
              field: channel.field,
              table,
            })
            const list = fields.get(key) ?? []
            if (!list.includes(channel.field)) {
              fields.set(key, [...list, channel.field])
            }
          }
        }
        return fields
      },

      /**
       * #getter
       * why a record's color object draws other than it says, per record: a
       * `domainMax` below its `domainMin`, a threshold whose cuts are unsorted
       * or whose `range` is not one longer, a `domainQuantile` outside 0.5 to
       * 1, `names` of the wrong length, a `scheme` no table holds, `unknown`
       * or `invalid` where nothing reads them, and a member of `scale` or
       * `legend` the viewer does not read. A bar or
       * point panel's value scale lists its ends' problems under
       * `rowPanels[i].encoding.x`, and a bar track's under
       * `columnTracks[i].encoding.y`. The viewer draws what it can, and the
       * scale's legend notes the first problem.
       */
      get scaleProblems(): RecordScaleProblem[] {
        return [
          ...this.colorRecordProblems.flatMap(({ record, problems }) =>
            problems.map(problem => ({ record, ...problem })),
          ),
          ...self.rowPanels.flatMap((panel, i) =>
            panel.mark === 'bar' || panel.mark === 'point'
              ? valueScaleProblems(panel.encoding.x).map(problem => ({
                  record: `rowPanels[${i}].encoding.x`,
                  ...problem,
                }))
              : [],
          ),
          ...self.columnTracks.flatMap((track, i) =>
            track.mark === 'bar' && track.encoding?.y
              ? valueScaleProblems(track.encoding.y).map(problem => ({
                  record: `columnTracks[${i}].encoding.y`,
                  ...problem,
                }))
              : [],
          ),
        ]
      },

      /**
       * #getter
       * the first problem of each declaration's records, keyed as
       * `resolvedScales` is, for its legend section's note
       */
      get scaleProblemNotes() {
        const notes = new Map<string, string>()
        for (const { key, problems } of this.colorRecordProblems) {
          const [first] = problems
          if (first && !notes.has(key)) {
            notes.set(key, first.message)
          }
        }
        return notes
      },

      /**
       * #getter
       * each color record with its declaration key and the problems its color
       * object has, checked once for `scaleProblems` and the legend notes both
       */
      get colorRecordProblems() {
        return self.colorRecords
          .filter(
            (record, i, all) =>
              all.findIndex(other => other.record === record.record) === i,
          )
          .map(({ record, channel, table }) => ({
            record,
            key: declarationKey({ spec: channel, field: channel.field, table }),
            problems: colorProblems(channel),
          }))
      },

      /**
       * #getter
       * whether an alignment mark with no `height` draws each span as a bar
       * under its row in place of filling the row behind the letters:
       * whenever the marks do not fill the cells (`cellsFilledBy`), a filled box
       * would paint over the residue colors the user picked. With the
       * letters too small to draw, the filled box is the only thing left to
       * read. A mark with `position: "pile"` draws sub-rows and reads none
       * of this.
       */
      get domainUnderline() {
        return (
          self.actuallyShowDomains &&
          self.cellsFilledBy !== 'marks' &&
          self.showMsaLetters
        )
      },

      /**
       * #getter
       * every filtered-on annotation resolved to the visible column span it is
       * drawn across, keyed by row name. Each row is ordered longest-first so a
       * nested short domain draws on top, and each band carries the lane the
       * sub-row layout puts it in. Resolved once here instead of per canvas
       * block per redraw; the letter renderer also reads the band colors to
       * pick legible letter colors.
       */
      get domainBands() {
        const { blanks } = self
        const bands = new Map<string, DomainBand[]>()
        for (const [name, annotations] of Object.entries(
          self.annotationsByRow,
        )) {
          const rowBands = annotations
            .toSorted((a, b) => len(b) - len(a))
            .map(annotation => {
              // annotation positions are 1-based and inclusive. endCol is
              // exclusive, one past the last residue's column, so the band does
              // not extend over a following gap run. An endpoint in a hidden
              // column moves to the neighboring boundary. Bands with no visible
              // columns, or naming a missing row, are dropped.
              const start = self.seqPosToGlobalCol(name, annotation.start - 1)
              const end = self.seqEndToGlobalCol(name, annotation.end - 1)
              if (start === undefined || end === undefined) {
                return undefined
              }
              const startCol = visibleColsBefore(blanks, start)
              const endCol = visibleColsBefore(blanks, end + 1)
              return endCol > startCol
                ? { annotation, startCol, endCol }
                : undefined
            })
            .filter(notEmpty)
            // numbered after filtering, so a dropped band leaves no gap
            .map((band, stackIndex) => ({ ...band, stackIndex }))
          if (rowBands.length > 0) {
            bands.set(name, packDomainLanes(rowBands))
          }
        }
        return bands
      },

      /**
       * #getter
       * the same bands ordered by start column, for left-to-right sweeps (the
       * letter renderer walks columns and needs the band covering each one)
       */
      get domainBandsByStart() {
        return bandsByStart(this.domainBands)
      },

      /**
       * #getter
       * the bands some alignment mark draws, which the pointer hits;
       * `domainBands` itself while a mark has no filter
       */
      get markedBands() {
        return markedBands(this.domainBands, self.alignmentMarks)
      },

      /**
       * #getter
       * the bands some mark with `position: "pile"` draws, packed into one
       * set of lanes per row between those marks; `domainBands` itself
       * while one of them has no filter
       */
      get piledBands() {
        return markedBands(
          this.domainBands,
          self.alignmentMarks.filter(mark => mark.position === 'pile'),
        )
      },

      /**
       * #getter
       * each alignment mark's spans per row: a piled mark's out of
       * `piledBands`, in the lanes it shares with the other piled marks, and
       * an overlapping mark's out of `domainBands`
       */
      get markBands() {
        return self.alignmentMarks.map(mark =>
          bandsPassing(
            mark.position === 'pile' ? this.piledBands : this.domainBands,
            mark.filter,
          ),
        )
      },

      /**
       * #getter
       * each alignment mark's spans per row ordered by start column, for the
       * letters over a mark as tall as the row
       */
      get markBandsByStart() {
        return this.markBands.map(bands =>
          bands === this.domainBands
            ? this.domainBandsByStart
            : bandsByStart(bands),
        )
      },

      /**
       * #getter
       * each alignment mark's fill per feature and its label channel,
       * resolved as a features panel resolves its own: the mark's
       * `encoding.color`, else the top-level `encoding.color`, else the
       * accession palette, with a feature's own `color` first, and its
       * `encoding.text`, else the top-level `encoding.text`. A mark that
       * names neither reuses `featureColors` and `featureLabels`.
       */
      get markStyles() {
        return self.alignmentMarks.map((mark, i) => {
          const written = mark.encoding?.color
          const fill = fieldChannel(written)
          const constant = constantColor(written)
          const features = self.markFeatures[i]!
          const label = mark.encoding?.text?.field
          return {
            colors: fill
              ? featureColorMap(
                  features,
                  { field: fill.field, ...this.scaleOf(fill, 'features') },
                  () => UNSCALED_FEATURE,
                )
              : constant === undefined
                ? this.featureColors
                : featureColorMap(features, undefined, () => constant),
            labels: label
              ? featureLabelMap(features, label)
              : this.featureLabels,
          }
        })
      },

      /**
       * #getter
       * each alignment mark with its spans per row, its colors and its labels,
       * in drawing order
       */
      get resolvedMarks(): ResolvedMark[] {
        const { markBands, markStyles } = this
        return self.alignmentMarks.map((mark, i) => ({
          ...mark,
          bands: markBands[i]!,
          ...markStyles[i]!,
        }))
      },

      /**
       * #getter
       * the features an alignment mark draws under the mouse, hit-tested
       * against the exact visible column span each box is drawn at (so it
       * matches the overlay across gaps)
       */
      get mouseOverDomains(): Annotation[] {
        const { mouseCol, mouseRow } = self
        const leaf = mouseRow === undefined ? undefined : self.leaves[mouseRow]
        if (!leaf || !self.drawsNamedRow(leaf) || mouseCol === undefined) {
          return noDomains
        }
        const hits = (this.markedBands.get(leaf.data.name) ?? [])
          .filter(b => mouseCol >= b.startCol && mouseCol < b.endCol)
          .map(b => b.annotation)
        return hits.length > 0 ? hits : noDomains
      },

      /**
       * #getter
       * the column-span highlights over the hovered cell of the alignment
       */
      get mouseOverHighlights() {
        const { mouseCol, mouseRow } = self
        return mouseCol === undefined || mouseRow === undefined
          ? []
          : self.resolvedHighlights.filter(
              h =>
                h.startCol !== undefined &&
                h.endCol !== undefined &&
                mouseCol >= h.startCol &&
                mouseCol <= h.endCol,
            )
      },

      /**
       * #getter
       * row index of the reference row (`relativeTo`), undefined when unset
       */
      get referenceRowIndex() {
        const { relativeTo } = self
        return relativeTo === undefined
          ? undefined
          : self.rowNamesSet.get(relativeTo)
      },

      /**
       * #getter
       * row indices highlighted by the current tree hover (a hovered internal
       * node highlights every tip below it). Shared by the tree and MSA overlay
       * canvases, via the memoized name->index map.
       */
      get hoveredRowIndices() {
        const { hoveredTreeNode, rowNamesSet } = self
        return hoveredTreeNode
          ? hoveredTreeNode.descendantNames
              .map(name => rowNamesSet.get(name))
              .filter(notEmpty)
          : []
      },

      /**
       * #getter
       * contiguous runs of `highlightedColumns`, so a run of highlighted columns
       * draws as one bordered band. Memoized because the overlay canvas redraws
       * on every mouse move.
       */
      get highlightedColumnRuns() {
        return consecutiveRuns(
          [...(self.highlightedColumns ?? [])].toSorted((a, b) => a - b),
        ).map(([start, end]) => ({ start, end }))
      },

      /**
       * #getter
       * `selection` projected onto what is on screen, the way
       * `resolvedHighlights` projects a column span and a row set. A
       * selection whose columns are all hidden, or whose rows are all
       * collapsed away or unknown, resolves to undefined.
       */
      get resolvedSelection(): ResolvedSelection | undefined {
        const { selection, rowNamesSet, numRows } = self
        const span =
          selection &&
          self.visibleSpan({ start: selection.start, end: selection.end })
        if (!selection || !span) {
          return undefined
        }
        const rowRuns = selection.rows
          ? consecutiveRuns(
              selection.rows
                .map(name => rowNamesSet.get(name))
                .filter(notEmpty)
                .toSorted((a, b) => a - b),
            )
          : numRows > 0
            ? [[0, numRows - 1] as [number, number]]
            : []
        return rowRuns.length > 0 ? { ...span, rowRuns } : undefined
      },

      /**
       * #getter
       * the columns and rows the selection covers, for the header's readout.
       * Columns count the file's columns from `start` to `end`, hidden ones
       * included, as `selectionFasta` copies them.
       */
      get selectionSize() {
        const resolved = this.resolvedSelection
        const span = self.selectionFileSpan
        return resolved && span
          ? {
              columns: span.end - span.start + 1,
              rows: sum(resolved.rowRuns.map(([a, b]) => b - a + 1)),
            }
          : undefined
      },

      /**
       * #getter
       * the selected block as FASTA: the selected rows on screen, top to
       * bottom, each with its letters across the file's columns from `start`
       * to `end`, gaps included
       */
      get selectionFasta() {
        const resolved = this.resolvedSelection
        const span = self.selectionFileSpan
        if (!resolved || !span) {
          return ''
        }
        const rows = resolved.rowRuns
          .flatMap(([first, last]) => self.leaves.slice(first, last + 1))
          .filter(leaf => self.drawsNamedRow(leaf))
          .flatMap(({ data: { name } }) => {
            const seq = self.rowSequence(name)
            return seq === undefined ? [] : [[name, seq] as const]
          })
        return blockFasta(rows, span.start, span.end)
      },

      /**
       * #method
       * per-column summary statistics: consensus residue and its identity
       * fraction, both conservation scores, gap fraction, and the sorted non-gap
       * residue distribution. undefined past the end of the alignment or for an
       * all-gap column.
       */
      columnStatsAt(col: number): ColumnStats | undefined {
        const { colStats, conservation, propertyConservation } = self
        return columnStats({
          col,
          colStats,
          conservation,
          propertyConservation,
        })
      },

      /**
       * #method
       */
      getRowData(name: string) {
        return {
          data: self.MSA?.getRowData(name),
          rowData: self.rowDataOf(name),
        }
      },

      /**
       * #method
       * a part's color with its scale resolved against the values its field
       * takes in `table`, less the values a legend click hid, or undefined
       * where it names no field
       */
      partColorScale(
        color: PartColor | undefined,
        table: ScaleTable,
      ): ResolvedPartColor | undefined {
        const channel = fieldChannel(color)
        const scale = channel ? this.scaleOf(channel, table) : undefined
        return channel && scale
          ? {
              field: channel.field,
              ...scale,
              colorOf: unhiddenColorOf(
                scale.colorOf,
                self.activeHiddenCategories.get(table)?.get(channel.field),
              ),
            }
          : undefined
      },

      /**
       * #getter
       * the scale `labels.encoding.color` reads `rowData` through. Resolved
       * once per change of the row table or the part, never per row per
       * frame, as are the other parts' scales.
       */
      get labelColorScale() {
        return this.partColorScale(self.labels?.encoding?.color, 'rows')
      },

      /**
       * #getter
       * the scale `rows.color` reads `rowData` through
       */
      get rowColorScale() {
        return this.partColorScale(self.rowColor, 'rows')
      },

      /**
       * #getter
       * the scale `branches.encoding.color` reads `rowData` through
       */
      get branchColorScale() {
        return this.partColorScale(self.branches?.encoding?.color, 'rows')
      },

      /**
       * #getter
       * the scale `nodes.encoding.color` reads the nodes' `support` through
       */
      get nodeColorScale() {
        return this.partColorScale(self.nodes?.encoding?.color, 'nodes')
      },

      /**
       * #getter
       * every color object the parts, the row panels and the column tracks
       * declare, keyed by declaration (`declarationKey`) and resolved
       * once over the union of the values its records' fields take, so a
       * value two rect panels share takes one color in both. A feature field reads
       * every feature loaded, so hiding a type in the filter dialog leaves the
       * rest in their colors, and its legend lists the values of the drawn
       * features. A column track reads its own values.
       */
      get resolvedScales() {
        const rows = Object.values(self.rowData)
        const { tree } = self
        const nodes = preorder(tree).filter(
          node => node !== tree && node.children.length > 0,
        )
        const { rowTableKeys } = this
        return new Map([
          ...this.rowIndependentScales,
          ...resolveShared(
            self.colorRecords
              .filter(record => rowTableKeys.has(colorRecordKey(record)))
              .map((record): ScaleUse =>
                record.table === 'rows' || record.table === 'nodes'
                  ? {
                      spec: record.channel,
                      field: record.channel.field,
                      table: record.table,
                      values:
                        record.table === 'rows'
                          ? rows.map(row => row?.[record.channel.field])
                          : nodes.map(node =>
                              nodeField(node, record.channel.field),
                            ),
                    }
                  : rowIndependentScaleUse(
                      record,
                      self.allAnnotations,
                      self.typeFilteredAnnotations,
                    ),
              ),
          ),
        ])
      },

      /**
       * #getter
       * the declaration keys a row-table or node-table record reads through
       */
      get rowTableKeys() {
        return new Set(
          self.colorRecords
            .filter(
              record => record.table === 'rows' || record.table === 'nodes',
            )
            .map(colorRecordKey),
        )
      },

      /**
       * #getter
       * the declarations no row-table or node-table record shares, resolved
       * apart from the rest, so a change of the row table or the tree leaves
       * them and the feature colors read through them as they are
       */
      get rowIndependentScales() {
        const { rowTableKeys } = this
        return resolveShared(
          self.colorRecords
            .filter(record => !rowTableKeys.has(colorRecordKey(record)))
            .map(record =>
              rowIndependentScaleUse(
                record,
                self.allAnnotations,
                self.typeFilteredAnnotations,
              ),
            ),
        )
      },

      /**
       * #method
       * the shared scale a record's color object resolves to
       */
      scaleOf(channel: ColorChannel, table: ScaleTable): SharedScale {
        const key = declarationKey({
          spec: channel,
          field: channel.field,
          table,
        })
        return (
          this.rowIndependentScales.get(key) ?? this.resolvedScales.get(key)!
        )
      },

      /**
       * #getter
       * each row panel's scale resolved against the values its field takes,
       * giving the colors, labels and legend entries, and a bar or point
       * panel's value scale. Reads no cell size, so a zoom reuses it and the
       * legends built from it.
       */
      get rowPanelScales(): RowPanelScale[] {
        const { rowData } = self
        const { fillPalette, featureColorScale, featureLabels } = this
        const inheritedConstant = constantColor(self.encoding?.color)
        const annotations = self.filteredAnnotations
        const hiddenRows = self.activeHiddenCategories.get('rows')
        const hiddenOf = (field: string) => hiddenRows?.get(field)
        const colorPart = (color: ColorChannel | undefined) => {
          const scale = color ? this.scaleOf(color, 'rows') : undefined
          return {
            colorField: color?.field,
            colors:
              color && scale
                ? colorByRow(
                    rowData,
                    color.field,
                    unhiddenColorOf(scale.colorOf, hiddenOf(color.field)),
                  )
                : new Map<string, string>(),
            hiddenRows: color
              ? rowsHolding(rowData, color.field, hiddenOf(color.field))
              : new Set<string>(),
            legendKey: scale?.key,
            legendTitle: scale?.title,
            legendNote: scale?.note,
            legend: scale?.items ?? [],
          }
        }
        return self.drawnRowPanels.map(({ panel }): RowPanelScale => {
          if (panel.mark === 'bar' || panel.mark === 'point') {
            const { x, color } = panel.encoding
            const values = rowNumbers(rowData, x.field)
            return {
              mark: panel.mark,
              field: x.field,
              header: panel.name ?? x.field,
              values,
              valueScale: resolveValueScale(
                x.scale,
                values.values(),
                panel.mark === 'bar',
              ),
              size:
                panel.mark === 'point'
                  ? (panel.encoding.size?.value ?? defaultPointSize)
                  : defaultPointSize,
              ...colorPart(color),
            }
          } else if (panel.mark === 'text') {
            const { text, color } = panel.encoding
            const texts = rowTexts(rowData, text.field)
            return {
              mark: panel.mark,
              field: text.field,
              header: panel.name ?? text.field,
              texts,
              widestText: widestLabel([...texts.values()], t =>
                self.measureText(t, self.textSize('base', labelFitFontSize)),
              ),
              ...colorPart(color),
            }
          } else if (panel.mark === 'features') {
            const fill = fieldChannel(panel.encoding?.color)
            const constant = constantColor(panel.encoding?.color)
            const filter = readFilters(panel.filter)
            const passing = markAnnotations(annotations, filter)
            const encoding = fill
              ? { field: fill.field, ...this.scaleOf(fill, 'features') }
              : constant === undefined
                ? featureColorScale
                : undefined
            const label = panel.encoding?.text?.field
            return {
              mark: panel.mark,
              coordinates: panel.coordinates,
              header: panel.name ?? '',
              field: encoding?.field,
              legendKey: encoding?.key,
              legendTitle: encoding?.title,
              colors:
                fill || constant !== undefined
                  ? featureColorMap(
                      passing,
                      encoding,
                      annotation =>
                        constant ?? fillPalette[annotation.accession]!,
                    )
                  : this.featureColors,
              labels: label ? featureLabelMap(passing, label) : featureLabels,
              legend:
                encoding?.items ??
                (constant === undefined && inheritedConstant === undefined
                  ? this.domainLegendItemsPassing([filter])
                  : []),
              legendNote: encoding?.note,
            }
          } else {
            const { color } = panel.encoding
            const { colorOf, items, note, key, title } = this.scaleOf(
              color,
              'rows',
            )
            return {
              mark: panel.mark,
              field: color.field,
              header: panel.name ?? color.field,
              legendKey: key,
              legendTitle: title,
              legendNote: note,
              colors: colorByRow(
                rowData,
                color.field,
                unhiddenColorOf(colorOf, hiddenOf(color.field)),
              ),
              legend: items,
            }
          }
        })
      },

      /**
       * #getter
       * each features track's fill and label per span, keyed by track id: a
       * span's own `color` first, then the track's `encoding.color`, else the
       * top-level one: a scale over one of its fields, or its `{value}`. The
       * label is the track's `encoding.text`, else the top-level one. Reads no cell size or hidden column, so a zoom or a gap toggle
       * reuses it.
       */
      get featureTrackScales() {
        return new Map(
          self.columnTracks
            .filter(track => track.mark === 'features')
            .map(track => {
              const annotations = trackAnnotations(track)
              const written = track.encoding?.color ?? self.encoding?.color
              const fill = fieldChannel(written)
              const scale = fill ? this.scaleOf(fill, 'features') : undefined
              const unscaled = constantColor(written) ?? UNSCALED_FEATURE
              const label = (track.encoding?.text ?? self.encoding?.text)?.field
              return [
                track.id,
                {
                  colors: featureColorMap(
                    annotations,
                    fill && scale ? { field: fill.field, ...scale } : undefined,
                    () => unscaled,
                  ),
                  labels: label
                    ? featureLabelMap(annotations, label)
                    : undefined,
                  scale,
                },
              ] as const
            }),
        )
      },

      /**
       * #getter
       * each bar, rect, text and link track's colors, keyed by track id, for
       * the tracks whose `encoding.color` or `color` sets them: the shared
       * scale its values read through, if any, `colorOf` over a value, the
       * color of each visible column's bar or rect cell, and a text track's
       * color per upper-case character. A value hidden through the legend
       * paints nothing, and `hiddenColumns` marks the columns holding one. An
       * identity scale paints each value that names a color. An arc's own
       * `color` wins over the scale at draw time.
       */
      get columnTrackColors() {
        const hiddenColumns = self.activeHiddenCategories.get('columns')
        return new Map(
          self.columnTracks.flatMap(track => {
            const channel = trackColorChannel(track)
            const scale = channel ? this.scaleOf(channel, 'columns') : undefined
            const identity = scale?.kind === 'identity'
            const hidden = channel
              ? hiddenColumns?.get(channel.field)
              : undefined
            const isHidden = (value: string | undefined) =>
              value !== undefined && !!hidden?.has(value)
            const colorOf = (value: string | undefined) =>
              isHidden(value)
                ? undefined
                : scale?.kind === 'identity'
                  ? paintableColor(scale.colorOf(value))
                  : scale?.colorOf(value)
            const constant = trackConstantColor(track)
            const raw = self.columnTrackContent.get(track.id)?.raw
            const letters = [...new Set(trackLetters(track))].flatMap(
              letter => {
                const value = letterValue(letter)
                const color =
                  value === undefined
                    ? undefined
                    : scale
                      ? colorOf(value)
                      : constant
                return value === undefined || color === undefined
                  ? []
                  : [[value, color] as const]
              },
            )
            return scale || constant !== undefined
              ? [
                  [
                    track.id,
                    {
                      scale,
                      colorOf,
                      isHidden,
                      identity,
                      columns: raw?.map(v =>
                        scale
                          ? colorOf(numberText(v))
                          : v === undefined
                            ? undefined
                            : constant,
                      ),
                      hiddenColumns: hidden
                        ? raw?.map(v => isHidden(numberText(v)))
                        : undefined,
                      letters:
                        track.mark === 'text'
                          ? Object.fromEntries(letters)
                          : undefined,
                    },
                  ] as const,
                ]
              : []
          }),
        )
      },

      /**
       * #getter
       * each row panel with its scale from `rowPanelScales` and its geometry:
       * the pixel column it draws in and, for a features panel, the spans per
       * row. Resolved once per change of those inputs, never per block per
       * frame.
       */
      get resolvedRowPanels(): ResolvedRowPanel[] {
        const scales = this.rowPanelScales
        let offsetX = 0
        return self.drawnRowPanels.map(({ panel, index }, drawn) => {
          const width = self.rowPanelWidths[drawn]!
          const base = { id: `rowpanel-${index}`, width, offsetX }
          offsetX += width
          const scale = scales[drawn]!
          if (panel.mark === 'features' && scale.mark === 'features') {
            const align = panel.transform?.[0]
            return {
              ...base,
              ...scale,
              ...featurePanelSpans({
                panel,
                width,
                colWidth: self.colWidth,
                domainBands: this.domainBands,
                annotationsByRow: self.annotationsByRow,
                shifts: align
                  ? this.featureAlignShifts.get(align.on)
                  : undefined,
              }),
            }
          } else if (scale.mark === 'features') {
            throw new Error(`row panel ${index} has a features scale`)
          } else if (scale.mark === 'rect' || scale.mark === 'text') {
            return { ...base, ...scale }
          } else {
            const { valueScale, ...rest } = scale
            return {
              ...base,
              ...rest,
              axis: valuePanelAxis(scale.mark, valueScale, width, scale.size),
            }
          }
        })
      },

      /**
       * #getter
       * the shift an `align` transform gives each row, keyed by the feature
       * name it aligns on: the offset putting the first drawn feature of that
       * name at zero, whatever a panel's `filter` passes. A row carrying no
       * such feature is absent, and keeps its own origin.
       */
      get featureAlignShifts(): Map<string, Map<string, number>> {
        const names = new Set(
          self.rowPanels.flatMap(panel =>
            panel.mark === 'features' && panel.coordinates === 'sequence'
              ? (panel.transform ?? []).map(t => t.on)
              : [],
          ),
        )
        return new Map(
          [...names].map(on => [
            on,
            new Map(
              Object.entries(self.annotationsByRow)
                .map(([name, annotations]) => {
                  const hit = annotations.find(a => featureName(a) === on)
                  return hit ? ([name, 1 - hit.start] as const) : undefined
                })
                .filter(notEmpty),
            ),
          ]),
        )
      },
    }))
    .views(self => ({
      /**
       * #getter
       * the color `labels.encoding.color` gives each tip label, by row name.
       * Undefined where it is unset, which leaves the labels the theme's text
       * color.
       */
      get labelColors() {
        const scale = self.labelColorScale
        return scale
          ? colorByRow(self.rowData, scale.field, scale.colorOf)
          : constantByKey(self.labels?.encoding?.color, self.rowNames)
      },

      /**
       * #getter
       * the wash `rows.color` draws over each row, indexed by row, or
       * undefined where it is unset. The overlay draws these, so a wash stays
       * out of the raster tile cache and its keys.
       */
      get rowColors(): (string | undefined)[] | undefined {
        const scale = self.rowColorScale
        const colors = scale
          ? colorByRow(self.rowData, scale.field, scale.colorOf)
          : constantByKey(self.rowColor, self.rowNames)
        return colors
          ? self.rowNames.map(name => {
              const color = colors.get(name)
              return color && withAlpha(color, rowColorAlpha)
            })
          : undefined
      },

      /**
       * #getter
       * the color `branches.encoding.color` gives each tree edge, by the node
       * id at the edge's far end, or undefined where it is unset. A node
       * takes the field value its tips agree on, so a clade of one value
       * colors down from where it splits off, and a node whose tips disagree
       * or whose value has no color is absent and draws in the default color.
       * A `{value}` paints every edge.
       *
       * The pass runs over the whole tree, never `root`, so a collapsed or
       * focused clade keeps the color the full tree gives it.
       */
      get branchColors(): Map<string, string> | undefined {
        const encoding = self.branchColorScale
        const order = preorder(self.tree)
        return encoding
          ? this.fieldBranchColors(encoding, order)
          : constantByKey(
              self.branches?.encoding?.color,
              order.map(node => node.id),
            )
      },

      /**
       * #method
       * the branch colors a field gives, each node taking the value its tips
       * agree on
       */
      fieldBranchColors(encoding: ResolvedPartColor, order: NodeWithIds[]) {
        const values = new Map<NodeWithIds, string | undefined>()
        const colors = new Map<string, string>()
        for (let i = order.length - 1; i >= 0; i--) {
          const node = order[i]!
          const value =
            node.children.length > 0
              ? sharedValue(node.children.map(child => values.get(child)))
              : self.rowDataOf(node.name)?.[encoding.field]
          values.set(node, value)
          const color =
            value === undefined ? undefined : encoding.colorOf(value)
          if (color) {
            colors.set(node.id, color)
          }
        }
        return colors
      },

      /**
       * #getter
       * the fill `nodes.encoding.color` gives each internal node's bubble, by
       * node id, or undefined where it is unset. A node with no label, or one
       * whose value the scale gives no color, keeps the plain bubble, and a
       * `{value}` fills every bubble. The pass runs over the whole tree, so a
       * collapsed or focused clade keeps its colors.
       */
      get nodeColors(): Map<string, string> | undefined {
        const encoding = self.nodeColorScale
        const order = preorder(self.tree)
        return encoding
          ? new Map(
              order.flatMap(node => {
                const color = encoding.colorOf(nodeField(node, encoding.field))
                return color ? [[node.id, color] as const] : []
              }),
            )
          : constantByKey(
              self.nodes?.encoding?.color,
              order.map(node => node.id),
            )
      },
    }))
    .actions(self => ({
      /**
       * #action
       * the family and base size the labels, headings and ticks take;
       * undefined gives each its own size back
       */
      setText(text?: TextStyle) {
        self.text = text
      },
      /**
       * #action
       */
      setTrackLabelsShown(arg: boolean) {
        self.trackLabelsShown = arg
      },
      /**
       * #action
       */
      setHeaderHeight(arg: number) {
        self.headerHeight = arg
      },
      /**
       * #action
       */
      setHideHeader(arg: boolean) {
        self.hideHeader = arg
      },
      /**
       * #action
       */
      setEmbeddedMode(arg: boolean) {
        self.embeddedMode = arg
      },
      /**
       * #action
       */
      setImportForm(arg: boolean) {
        self.importForm = arg
      },
      /**
       * #action
       * focus the subtree a click `y` pixels down the tree overview lands on.
       * A click inside the box already drawn there clears the focus, the way
       * clicking the focused branch again does.
       */
      treeOverviewClick(y: number) {
        const hit = self.treeOverviewHit(y)
        const focus = self.treeOverviewFocusRows
        const inside =
          !!focus && !!hit && hit.rows[0] >= focus[0] && hit.rows[1] <= focus[1]
        self.setShowOnly(inside || !hit ? undefined : hit.id)
      },
      /**
       * #action
       * set the height of the track `id`; see `tracks`
       */
      setTrackHeight(id: string, height: number) {
        writeTrack(self.tracks, id, { height })
      },
      /**
       * #action
       * Return to the import form: reset every property not in
       * `preservedOnReset` to its default, keeping `rows.tree.order`,
       * `nodes.show`, `nodes.labels`, `labels.show`, `labels.align`,
       * `branches.show` and `branches.lengths`, and the sub-row layout as the one
       * piled mark over every feature where a mark piles, then
       * clear the file-derived volatiles applySnapshot does not touch.
       */
      reset() {
        const order = self.rowAxis.tree?.order
        const nodes = nodesWith(
          undefined,
          self.nodesShown,
          self.nodeLabelsShown,
        )
        const piled = self.alignmentMarks.some(m => m.position === 'pile')
        const branches = branchesWith(
          undefined,
          self.branchesShown,
          self.branchLengths,
        )
        const labels = labelsWith(
          undefined,
          self.labelsShown,
          self.labelsAlign,
          hostLabelsAlign,
        )
        self.resetCount++
        self.loadWarnings = []
        self.dismissedWarnings = []
        self.setStatus(undefined)
        applySnapshot(
          self,
          Object.fromEntries([
            ...Object.entries(
              getSnapshot(self) as Record<string, unknown>,
            ).filter(([key]) => preservedOnReset.has(key)),
            ...(order ? [['rows', { tree: { order } }] as const] : []),
            ...(nodes ? [['nodes', nodes] as const] : []),
            ...(labels ? [['labels', labels] as const] : []),
            ...(branches ? [['branches', branches] as const] : []),
            ...(piled
              ? [['marks', marksAtPosition(undefined, 'pile')] as const]
              : []),
          ]),
        )
        self.setError(undefined)
        self.setAnnotations([])
        self.setHighlightedColumns(undefined)
        self.transientHighlights = {}
        self.setMousePos(undefined, undefined)
        self.setMouseClickPos(undefined, undefined)
        self.setHoveredTreeNode(undefined)
        self.setHoveredHighlight(undefined)
      },
      /**
       * #action
       */
      async exportSVG(opts: ExportSvgOptions) {
        const { renderToSvg } = await import('./renderToSvg.tsx')
        if (isStateTreeNode<MsaViewStateModel>(self)) {
          const html = await renderToSvg(self, opts)
          const blob = new Blob([html], { type: 'image/svg+xml' })
          saveAs(blob, exportFileName(self.msaFilehandle, 'svg'))
        }
      },
      /**
       * #action
       * save `treeNewick` as a file
       */
      exportNewick() {
        const blob = new Blob([self.treeNewick], { type: 'text/plain' })
        saveAs(
          blob,
          exportFileName(
            self.treeFilehandle ?? self.msaFilehandle,
            'nwk',
            'tree',
          ),
        )
      },
      /**
       * #action
       * show or hide an annotation type. Only a choice that differs from the
       * type's default is recorded; see `turnedOffFeatures`
       */
      setFilter(accession: string, shown: boolean) {
        // only a departure from the accession's default is recorded
        if (shown === self.defaultOffAccessions.has(accession)) {
          self.turnedOffFeatures.set(accession, !shown)
        } else {
          self.turnedOffFeatures.delete(accession)
        }
      },
      /**
       * #action
       * `setFilter` over many accessions as one change, so the overlay draws
       * once
       */
      setFilters(accessions: readonly string[], shown: boolean) {
        for (const accession of accessions) {
          this.setFilter(accession, shown)
        }
      },
      /**
       * #action
       * replace the `{field, value}` pairs the legend hides
       */
      setHiddenCategories(hidden: HiddenCategory[]) {
        self.hiddenCategories.replace(hidden)
      },
      /**
       * #action
       * a click on a legend row: hides the value it keys, or shows it again.
       * A row of the accession key turns its feature type off or on in the
       * filter dialog's `turnedOffFeatures`
       */
      toggleLegendItem(hides: LegendHides, value: string) {
        if (hides.kind === 'featureType') {
          this.setFilter(value, self.featureOff(value))
        } else {
          self.hiddenCategories.replace(
            toggledCategories(self.hiddenCategories, hides.fields, value),
          )
        }
      },

      /**
       * #action
       */
      fit() {
        // two passes: each direction's viewport depends on whether the other
        // overflows (the minimap takes height, the vertical scrollbar width).
        // Fit shrinks an alignment into the window but never grows one past
        // the default cell size, which would stretch a small alignment's rows
        // and columns out of proportion
        transaction(() => {
          for (let pass = 0; pass < 2; pass++) {
            this.fitHorizontally(homeColWidth)
            this.fitVertically(homeRowHeight)
          }
        })
      },
      /**
       * #action
       */
      fitVertically(maxRowHeight: number = maxCellSize) {
        if (self.numRows > 0) {
          self.setRowHeight(
            clamp(
              self.msaAreaHeight / self.numRows,
              minRowHeight,
              maxRowHeight,
            ),
          )
        }
        self.scrollY = 0
      },
      /**
       * #action
       * zoom and scroll so a span fills the alignment's width, in highlight
       * coordinates (see visibleSpan). Does nothing before the viewer knows
       * its width, or for a span that resolves to no visible column.
       */
      zoomToRegion(region: Region) {
        const span = self.visibleSpan(region)
        if (!span || !self.viewInitialized) {
          return
        }
        transaction(() => {
          self.setColWidth(
            clamp(
              self.msaCanvasWidth / (span.endCol - span.startCol + 1),
              minColWidth,
              maxCellSize,
            ),
          )
          self.scrollX = clamp(
            -span.startCol * self.colWidth,
            self.maxScrollX,
            0,
          )
        })
      },
      /**
       * #action
       * zoomToRegion, and for a region naming a row, also scroll that row to
       * the middle of the alignment, as Go to does. What `region` opens on; a
       * caller following a range as it moves wants zoomToRegion alone, which
       * leaves the reader's vertical scroll where they put it.
       */
      revealRegion(region: Region) {
        transaction(() => {
          this.zoomToRegion(region)
          const row =
            region.row === undefined
              ? undefined
              : self.rowNamesSet.get(region.row)
          if (row !== undefined && self.viewInitialized) {
            self.setScrollY(
              -(row + 0.5) * self.rowHeight + self.msaAreaHeight / 2,
            )
          }
        })
      },
      /**
       * #action
       * zoom and scroll so the selected columns fill the alignment's width,
       * and, where the selection names its rows, so those rows fill its height
       */
      zoomToSelection() {
        const { selection, resolvedSelection } = self
        if (!selection || !resolvedSelection) {
          return
        }
        transaction(() => {
          this.zoomToRegion({ start: selection.start, end: selection.end })
          if (selection.rows && self.viewInitialized) {
            const { rowRuns } = resolvedSelection
            const first = rowRuns[0]![0]
            const last = rowRuns.at(-1)![1]
            self.setRowHeight(
              clamp(
                self.msaAreaHeight / (last - first + 1),
                minRowHeight,
                maxCellSize,
              ),
            )
            self.scrollY = clamp(-first * self.rowHeight, self.maxScrollY, 0)
          }
        })
      },
      /**
       * #action
       * select the block between two cells given as visible column and row
       * indices, the coordinates a drag reports, clamped to the alignment. A
       * cell with no `row` selects the columns across every row, and so does a
       * block spanning every row on screen.
       */
      selectBlock(
        anchor: { col: number; row?: number },
        head: { col: number; row?: number },
      ) {
        const { numColumns, numRows, rowNames } = self
        if (numColumns === 0 || numRows === 0) {
          return
        }
        const [startCol, endCol] = clampedSpan(
          anchor.col,
          head.col,
          numColumns - 1,
        )
        const [firstRow, lastRow] =
          anchor.row === undefined || head.row === undefined
            ? [0, numRows - 1]
            : clampedSpan(anchor.row, head.row, numRows - 1)
        const everyRow = firstRow === 0 && lastRow === numRows - 1
        self.setSelection({
          start: self.visibleColToGlobalCol(startCol) + 1,
          end: self.visibleColToGlobalCol(endCol) + 1,
          ...(everyRow ? {} : { rows: rowNames.slice(firstRow, lastRow + 1) }),
        })
      },
      /**
       * #action
       */
      fitHorizontally(maxColWidth: number = maxCellSize) {
        if (self.numColumns > 0) {
          // msaCanvasWidth excludes the vertical scrollbar's 20px
          self.setColWidth(
            clamp(
              self.msaCanvasWidth / self.numColumns,
              minColWidth,
              maxColWidth,
            ),
          )
        }
        self.scrollX = 0
      },

      afterCreate() {
        const awaitingTree = () => !!self.treeFilehandle && !self.data.tree
        const awaitingFiles = () =>
          awaitingTree() ||
          (!!self.msaFilehandle && !self.data.msa) ||
          (!!self.treeMetadataFilehandle && !self.data.treeMetadata)

        // `collapse`, `focus` and `rotate` marks seed `collapsed`, `showOnly`
        // and `rotated` once, and again after `setClades` or `clearNodeState`,
        // so expanding a seeded clade sticks, in a shared link too. A tree
        // filehandle holds it back, since `dataInitialized` is true while the
        // tree is still the flat stub.
        addDisposer(
          self,
          reaction(
            () =>
              self.dataInitialized && !awaitingTree() && !self.cladesSeeded
                ? getSnapshot(self.clades)
                : undefined,
            clades => {
              if (clades?.length) {
                self.seedCladeOps()
              }
            },
            { fireImmediately: true, equals: compareStructural },
          ),
        )

        // zoomToRegion needs a width and resolves residues through the visible
        // columns, so this waits for both, and for a tree file whose collapsed
        // clades would hide columns and move the target after the zoom
        addDisposer(
          self,
          autorun(() => {
            const { region } = self
            if (
              region &&
              self.viewInitialized &&
              self.numColumns > 0 &&
              !awaitingTree()
            ) {
              this.revealRegion(region)
              self.setRegion(undefined)
            }
          }),
        )

        // a collapse, a focus, a filter, a trim or a smaller cell can leave the
        // scroll past the end of what is left, which would draw off screen. The
        // size also shrinks between files as they load, where a restored scroll
        // is kept
        addDisposer(
          self,
          reaction(
            () => ({ width: self.totalWidth, height: self.totalHeight }),
            (now, last) => {
              if (self.viewInitialized && !awaitingFiles()) {
                if (now.width < last.width) {
                  self.setScrollX(self.scrollX)
                }
                if (now.height < last.height) {
                  self.setScrollY(self.scrollY)
                }
              }
            },
            { equals: compareStructural },
          ),
        )

        // the matchMedia query is pinned to the current device pixel ratio, so
        // each change re-registers against the new one
        if (
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function'
        ) {
          let mql = devicePixelRatioQuery()
          const onChange = () => {
            self.setHighResScaleFactor(window.devicePixelRatio)
            mql.removeEventListener('change', onChange)
            mql = devicePixelRatioQuery()
            mql.addEventListener('change', onChange)
          }
          mql.addEventListener('change', onChange)
          addDisposer(self, () => {
            mql.removeEventListener('change', onChange)
          })
        }

        // a webfont the text style names draws and measures as a fallback face
        // until it loads, so each finished load runs the readers of fontFace
        // again
        if (typeof document !== 'undefined' && 'fonts' in document) {
          const { fonts } = document
          const onLoad = () => {
            if (isAlive(self) && self.text?.family) {
              self.countFontLoad()
            }
          }
          fonts.addEventListener('loadingdone', onLoad)
          addDisposer(self, () => {
            fonts.removeEventListener('loadingdone', onLoad)
          })
          addDisposer(
            self,
            reaction(
              () => self.text?.family,
              family => {
                if (family) {
                  fonts.load(`16px ${family}`).then(onLoad, (e: unknown) => {
                    console.error(e)
                  })
                }
              },
              { fireImmediately: true },
            ),
          )
        }

        installFilehandleLoader(self, {
          what: 'tree',
          getFilehandle: () => self.treeFilehandle,
          onLoad: text => {
            self.data.setTree(text)
          },
          setLoading: arg => {
            self.setLoadingTree(arg)
          },
          clearFilehandle: () => {
            self.setTreeFilehandle(undefined)
          },
        })

        // treeMetadata has no import-form step, so no loading flag or cancel
        installFilehandleLoader(self, {
          what: 'row metadata',
          optional: true,
          getFilehandle: () => self.treeMetadataFilehandle,
          onLoad: text => {
            self.data.setTreeMetadata(text)
          },
          clearFilehandle: () => {
            self.setTreeMetadataFilehandle(undefined)
          },
        })

        // parses data.gff into annotations. Clearing the text, or text that
        // does not parse, clears only the annotations this autorun applied, not
        // ones a host set directly
        let appliedGFF = false
        const clearApplied = () => {
          if (appliedGFF) {
            appliedGFF = false
            self.setAnnotations([])
          }
        }
        addDisposer(
          self,
          autorun(() => {
            const gffText = self.data.gff
            if (gffText) {
              try {
                self.applyGFFText(gffText)
                appliedGFF = true
              } catch (e) {
                console.error(e)
                self.addWarning(`The annotations did not parse: ${String(e)}`)
                clearApplied()
              }
            } else {
              clearApplied()
            }
          }),
        )

        // gffFilehandle loads into data.gff, which the autorun above parses
        installFilehandleLoader(self, {
          what: 'annotations',
          optional: true,
          getFilehandle: () => self.gffFilehandle,
          onLoad: text => {
            self.data.setGFF(text)
          },
          clearFilehandle: () => {
            self.setGFFFilehandle(undefined)
          },
        })

        installFilehandleLoader(self, {
          what: 'alignment',
          getFilehandle: () => self.msaFilehandle,
          onLoad: text => {
            self.data.setMSA(text)
          },
          setLoading: arg => {
            self.setLoadingMSA(arg)
          },
          clearFilehandle: () => {
            self.setMSAFilehandle(undefined)
          },
        })

        // Keep computeds alive that are read outside reactions, so they are not
        // recomputed on every access: self.columns (and through it the
        // parseMSA result), and the column statistics that dynamic color
        // schemes and the mousemove-driven hover tooltip read.
        // xref solution https://github.com/mobxjs/mobx/issues/266#issuecomment-222007278
        // xref problem https://github.com/GMOD/react-msaview/issues/75
        addDisposer(
          self,
          autorun(() => {
            if (
              self.resolvedResidues.fill?.dynamic ||
              self.resolvedResidues.color?.dynamic
            ) {
              readComputed(self.colStats)
            }
            if (self.showColumnStats) {
              readComputed(
                self.colStats,
                self.conservation,
                self.propertyConservation,
              )
            }
            readComputed(self.columns)
          }),
        )
      },
    }))
    .preProcessSnapshot((snapshot: unknown) =>
      liftSpellings(snapshot, defaults),
    )
    .postProcessSnapshot(({ data, columnTracks, snapshotInput, ...rest }) =>
      // stripDefault handles per-property defaults; this drops inline documents
      // whose filehandle can refetch them, and the keys of unset properties
      definedMembers({
        ...rest,
        ...smallColumnTracks(columnTracks, maxInlineSnapshotBytes),
        data: definedMembers({
          ...(rest.treeFilehandle ? {} : { tree: data.tree }),
          ...(rest.msaFilehandle ? {} : { msa: data.msa }),
          ...(rest.treeMetadataFilehandle
            ? {}
            : { treeMetadata: data.treeMetadata }),
          ...(rest.gffFilehandle ? {} : { gff: data.gff }),
        }),
      }),
    )
}

export default stateModelFactory

export type MsaViewStateModel = ReturnType<typeof stateModelFactory>
// `type` is any view type name, so a host that composes MSAModelF() under its
// own name hands its model to `MSAView` as it is
export type MsaViewModel = Omit<Instance<MsaViewStateModel>, 'type'> & {
  type: string
}
