import type { TickFormat, ValueScale } from './components/axis.ts'
import type { FieldPredicate } from './fieldPredicate.ts'
import type { LegendItem } from './legendSpec.ts'
import type {
  ColorChannel,
  ColorSpec,
  ColorValue,
  SharedScale,
} from './scales.ts'
import type { Annotation } from 'msa-parsers'

export interface Accession {
  accession: string
  name: string
  description: string
}
/**
 * The draw routine a track takes, which drawTracks.ts dispatches on: a data
 * track's `mark`, or one of the tracks the viewer computes, the ruler, the
 * logo, the reference row and the highlight strip. It never reaches a
 * snapshot, where a column track names its geometry as `mark`.
 */
export type TrackKind =
  | 'text'
  | 'bar'
  | 'logo'
  | 'link'
  | 'ruler'
  | 'reference'
  | 'highlights'
  | 'features'
  | 'rect'

export interface BasicTrackModel {
  id: string
  name: string
  height: number
  kind: TrackKind
  // whether a divider under the track resizes it, writing `tracks[id].height`
  resizable?: boolean
}

export interface TextTrackModel extends BasicTrackModel {
  customColorScheme?: Record<string, string>
  data?: string
}

// a track that draws a per-column bar chart (conservation, property
// conservation), or a rect of one cell per column. `columnColors` holds the
// color of each visible column's bar or cell where a scale colors them.
export interface BarTrackModel extends BasicTrackModel {
  barColor?: string
  columnColors?: (string | undefined)[]
}

// a pair of columns joined by an arc, resolved to 0-based visible columns for
// the renderer. `given` holds a data track's ends as its spec wrote them, the
// residues of the track's `row` or 1-based columns, for the tooltip
export interface Arc {
  start: number
  end: number
  color?: string
  value?: number
  name?: string
  given?: { start: number; end: number }
}

// a link track, which joins pairs of columns with arcs (RNA base pairs,
// disulfide bonds, residue contacts). `row` names the row a data track's arcs index
export interface ArcTrackModel extends BasicTrackModel {
  arcs?: Arc[]
  arcColor?: string
  row?: string
}

/**
 * A bracket-mark highlight placed in the highlight strip: its `key` in
 * `resolvedHighlights`, its visible columns, and the lane it stacks into.
 * `nextStartCol` is where the next bracket in its lane starts, as far as its
 * label may run.
 */
export interface HighlightBand {
  key: string
  startCol: number
  endCol: number
  lane: number
  nextStartCol?: number
  label?: string
  color?: string
}

// labeled brackets over the columns each highlight covers, one lane per level
// of overlap
export interface HighlightTrackModel extends BasicTrackModel {
  bands?: HighlightBand[]
}

/**
 * One span of a features track at the visible columns it covers, `endCol`
 * exclusive, and the lane it packs into out of the `laneCount` the track's
 * overlaps need
 */
export interface ColumnSpan {
  annotation: Annotation
  startCol: number
  endCol: number
  lane: number
  laneCount: number
}

// spans over columns, drawn as boxes or strand arrows and packed into lanes
// where they overlap
export interface FeatureTrackModel extends BasicTrackModel {
  spans?: ColumnSpan[]
}

export interface BasicTrack {
  model: TextTrackModel &
    BarTrackModel &
    ArcTrackModel &
    HighlightTrackModel &
    FeatureTrackModel
}

// one arc of a link track, in the snapshot's own coordinates: 1-based and
// inclusive, alignment columns unless the track names a `row`. `value`, such
// as a contact probability, is what the track's `encoding.color` reads, and
// the arc's own `color` wins over it. The tooltip over an arc shows its `name`.
export interface ArcSpec {
  start: number
  end: number
  color?: string
  value?: number
  name?: string
}

/**
 * One span of a features track, in the snapshot's own coordinates: 1-based and
 * inclusive, alignment columns unless the track names a `row`. A `strand` draws
 * it as an arrow, its own `color` wins over any scale, and every field but
 * `start` and `end` is one the track's encoding can read.
 */
export interface SpanSpec {
  start: number
  end: number
  name?: string
  description?: string
  /** a GFF feature type; `exon`, `CDS` and the UTRs draw as numbered segments */
  type?: string
  strand?: '+' | '-'
  color?: string
  [field: string]: string | number | undefined
}

/**
 * The channels a column track reads. `y.scale` maps a bar's value onto its
 * height. `color` is one color as `{value}`, or else reads the track's own
 * values through its `scale`: a bar's or a rect's numbers, a link's `value`,
 * a text track's upper-case characters, as the cells when `residues` writes
 * a `fill`, else as the letters. A features track reads `color` and `text` off its spans' fields.
 */
export interface ColumnTrackEncoding {
  color?: ColorChannel | ColorSpec
  text?: FieldChannel
  y?: { scale?: ValueScaleSpec }
}

// a track supplied as data in the snapshot rather than computed from the
// alignment. `values` index alignment columns, or the 1-based residues of
// `row` when it names one: a number each on a bar or rect, or null for none, a character each
// of a string on a text track. `arcs` (link) name two such positions each, and
// `features` (features) the two ends of a span.
export interface ColumnTrackSpec {
  id: string
  name: string
  mark: 'bar' | 'rect' | 'text' | 'link' | 'features'
  values?: (number | null)[] | string
  arcs?: ArcSpec[]
  features?: SpanSpec[]
  encoding?: ColumnTrackEncoding
  /** how a features track's overlapping spans share its height */
  position?: FeaturePosition
  row?: string
  height?: number
}

/** a channel fed by a field, with no scale between them */
export interface FieldChannel {
  field: string
}

/**
 * A rect panel: one cell per row, its `color` read from a `rowData` field
 * through a color object, which is ggtree's `gheatmap`. `width` is in pixels
 * and defaults to the row height, and `name` labels the column and defaults
 * to the field. Rect panels declaring the same scale and legend title share
 * one scale and one legend.
 */
export interface RowRectSpec {
  mark: 'rect'
  encoding: { color: ColorChannel }
  width?: number
  name?: string
}

/**
 * The channels a `features` panel, a features track or an alignment mark
 * reads off the feature table: the `color` of each span, one color as
 * `{value}` or a field through a scale, and the `text` drawn inside it. The
 * top-level `encoding` holds what each of them reads where it names none.
 */
export interface FeatureEncodingSpec {
  color?: ColorChannel | ColorValue
  text?: FieldChannel
}

/**
 * Shifts each row so that the first feature named `on` starts at zero, which
 * is gggenes' `make_alignment_dummies`, whether or not the panel's `filter`
 * passes that feature. Only `coordinates: "sequence"` reads it.
 */
export interface AlignTransform {
  type: 'align'
  on: string
}

/** the coordinate system a features panel draws in, ggplot's coord */
export type FeatureCoordinates = 'alignment' | 'sequence'

/**
 * A features panel: the GFF's spans per row passing every `filter` test, as
 * arrows where they carry a strand. `coordinates: "alignment"` draws them in
 * the alignment's columns, and `coordinates: "sequence"` in each row's own
 * residue positions on one linear scale, so a genome with no alignment has an
 * x.
 */
export interface RowFeaturesSpec {
  mark: 'features'
  coordinates: FeatureCoordinates
  width?: number
  name?: string
  filter?: FeatureFilter[]
  encoding?: FeatureEncodingSpec
  transform?: AlignTransform[]
  /** how overlapping features share the row's height; see docs/layers.md */
  position?: FeaturePosition
}

/** A test a feature's field passes, read as `encoding.color` reads it */
export type FeatureFilter = RowFilter

/**
 * A features mark's definition, as jbrowse-components' and Vega-Lite's mark
 * definitions spell one: its `type`, and the `height` of its spans, pixels or
 * `{band}` a fraction of the row height
 */
export interface FeaturesMarkDef {
  type: 'features'
  height?: number | { band: number }
}

/**
 * The span mark in the alignment panel, over the features passing every
 * `filter`: filled and labeled through `encoding` as a features panel is.
 * `mark` is the type alone, or a definition naming the spans' height. A span
 * as tall as the row covers its cells, and a shorter one is a bar at the foot
 * of the row. A mark with `position: "pile"` packs its spans into sub-rows, in
 * lanes every piled mark of the row shares, and reads no height. See
 * docs/layers.md
 */
export interface AlignmentFeaturesSpec {
  mark: 'features' | FeaturesMarkDef
  filter?: FeatureFilter[]
  encoding?: FeatureEncodingSpec
  position?: MarkPosition
}

/** a mark the alignment panel draws over its cells, in `marks` */
export type AlignmentMarkSpec = AlignmentFeaturesSpec

/**
 * How overlapping spans share a row's or a track's height: `pile` packs them
 * into lanes, gggenomes' `position_pile`, and `strandpile` packs each strand
 * on its own, the forward spans above the reverse ones
 */
export type FeaturePosition = 'pile' | 'strandpile'

/**
 * How an alignment mark's spans share a row: `overlap` draws each over the
 * row, longest first, and `pile` packs overlapping spans into sub-rows, one
 * set of lanes between every piled mark of the row
 */
export type MarkPosition = 'overlap' | 'pile'

/**
 * The scale a bar or point mark reads a number through into a length: `linear`
 * (the default) or `log`, each end pinned by `domainMin` or `domainMax` or
 * following the values, clipped at the nearest-rank `domainQuantile` (0.5 to
 * 1, the default the extremes)
 */
export interface ValueScaleSpec {
  type?: 'linear' | 'log'
  domainMin?: number
  domainMax?: number
  domainQuantile?: number
}

/** a channel reading a numeric field through a value scale */
export interface ValueChannel {
  field: string
  scale?: ValueScaleSpec
}

interface RowValueSpec {
  encoding: { x: ValueChannel; color?: ColorChannel }
  width?: number
  name?: string
}

/**
 * A bar per row, from the panel's left edge to its `x` field's value through
 * `encoding.x.scale`, filled through `encoding.color` where one is set, which
 * is ggtree's `geom_facet(geom_col)`. `width` defaults to 80, and `name`,
 * the title of the axis the header band draws, to the field. A linear scale
 * with no `domainMin` starts at 0.
 */
export interface RowBarSpec extends RowValueSpec {
  mark: 'bar'
}

/** a channel holding one number for every record */
export interface NumberValue {
  value: number
}

/**
 * A dot per row at its `x` field's value, as a `bar` reads it,
 * `encoding.size.value` pixels across (6 by default, at most the row height):
 * ggtree's `geom_facet(geom_point)`
 */
export interface RowPointSpec extends RowValueSpec {
  mark: 'point'
  encoding: RowValueSpec['encoding'] & { size?: NumberValue }
}

/**
 * A `rowData` field printed beside each row in the panel's width, colored
 * through `encoding.color` where one is set. `width` defaults to 80, and
 * `name` to the field. A `width` of `fit` takes the width of the widest text
 * at the size the panel draws at most, plus its padding.
 */
export interface RowTextSpec {
  mark: 'text'
  encoding: { text: FieldChannel; color?: ColorChannel }
  width?: number | 'fit'
  name?: string
}

/**
 * A panel left of the alignment on the row scale, the counterpart of
 * ColumnTrackSpec on the column scale. See docs/layers.md
 */
export type RowPanelSpec =
  | RowRectSpec
  | RowFeaturesSpec
  | RowBarSpec
  | RowPointSpec
  | RowTextSpec

/**
 * The guide of a panel's value scale, which the header band draws: the scale,
 * the panel pixels of its low and high ends, and how a tick is labeled
 */
export interface PanelAxis {
  scale: ValueScale
  extent: readonly [number, number]
  format: TickFormat
}

interface ResolvedPanelBase {
  id: string
  header: string
  width: number
  offsetX: number
  axis?: PanelAxis
  legend: LegendItem[]
  /** the scale this panel's entries list under; absent means the domain key */
  legendKey?: string
  legendTitle?: string
  legendNote?: string
}

/**
 * A rect panel with its scale resolved: the color each row takes, keyed by row
 * name, and the pixel column the panel draws in.
 */
export interface ResolvedRectPanel extends ResolvedPanelBase {
  mark: 'rect'
  field: string
  colors: Map<string, string>
}

/** one feature of a features panel, at its pixel span inside the panel */
export interface RowPanelSpan {
  annotation: Annotation
  xStart: number
  xEnd: number
  lane: number
  laneCount: number
}

/**
 * A features panel with its coordinates and its scale resolved: the spans per
 * row name in panel pixels, the fill and outline of each feature, and the
 * label its `label` channel draws. `field` is the field its color scale reads,
 * which its legend is titled by.
 */
export interface ResolvedFeaturePanel extends ResolvedPanelBase {
  mark: 'features'
  coordinates: FeatureCoordinates
  field?: string
  spans: Map<string, RowPanelSpan[]>
  colors: Map<Annotation, { fill: string; stroke: string }>
  labels?: Map<Annotation, string>
}

/**
 * A bar or point panel with its scales resolved: each row's value, the color
 * `encoding.color` gives it (none where the record sets no color), and the
 * axis its value scale draws. `colorField` is the field the color reads, and
 * `hiddenRows` the rows whose value of it a legend click hid, which draw no
 * mark.
 */
export interface ResolvedValuePanel extends ResolvedPanelBase {
  mark: 'bar' | 'point'
  field: string
  colorField?: string
  values: Map<string, number>
  colors: Map<string, string>
  hiddenRows: Set<string>
  size: number
  axis: PanelAxis
}

/**
 * A text panel with each row's text and the color `encoding.color` gives it.
 * A row in `hiddenRows` holds a color value a legend click hid, and prints
 * nothing.
 */
export interface ResolvedTextPanel extends ResolvedPanelBase {
  mark: 'text'
  field: string
  colorField?: string
  texts: Map<string, string>
  // the widest text at the size the panel draws at most, px
  widestText: number
  colors: Map<string, string>
  hiddenRows: Set<string>
}

export type ResolvedRowPanel =
  | ResolvedRectPanel
  | ResolvedFeaturePanel
  | ResolvedValuePanel
  | ResolvedTextPanel

// One contiguous run where a row's residues and a structure's line up 1:1, as
// SIFTS reports them. A position no segment covers is unmapped.
export interface ResidueSegment {
  rowStart: number
  rowEnd: number
  structStart: number
  structEnd: number
}

// the structure half of a mapping. `id` is whatever the producer calls the
// entry (a PDB id, an AlphaFold accession); `asymId` names the chain and
// distinguishes two mappings onto the same entry
export interface MappedStructure {
  id: string
  kind?: 'experimental' | 'predicted'
  asymId?: string
  /**
   * which id `asymId` is, the file's `label_asym_id` or the author's
   * `auth_asym_id`. Unset reads as either, label first, which is right for the
   * common entry whose two ids agree and wrong where they collide.
   */
  asymIdKind?: 'label' | 'auth'
  url?: string
}

/**
 * The structure residue for each residue of a row, computed outside the viewer
 * (SIFTS, an AlphaFold model, a curator). Sequence equality misplaces tagged
 * constructs, truncations and subsequence rows; see docs/layers.md.
 *
 * Positions are 1-based and inclusive on both sides, as GFF and `highlights`
 * are. Structure positions are `label_seq_id`, the index into the entity's
 * SEQRES; author numbering carries insertion codes and is not used.
 *
 * `unobserved` is in structure positions: present in SEQRES with no
 * coordinates, as distinct from a residue the structure lacks.
 */
export interface ResidueMapping {
  row: string
  accession?: string
  structure: MappedStructure
  segments: ResidueSegment[]
  unobserved?: [number, number][]
  /**
   * ungapped length of the row this was computed against. When set, the viewer
   * ignores the mapping if the loaded row's length differs, as it does after a
   * re-alignment, revision or swapped sequence.
   */
  rowLength?: number
  generated?: {
    by?: string
    date?: string
    sourceSha256?: string
  }
}

// why a mapping, or one segment of it, is ignored, so a host can tell "no
// structure for this row" from "the mapping no longer matches what is loaded"
export interface ResidueMappingProblem {
  row: string
  structureId: string
  /**
   * `mapping` ignores the whole mapping, because the problem concerns its row.
   * `segment` ignores only that segment and keeps the rest.
   */
  scope: 'mapping' | 'segment'
  reason: string
}

// a lookup result in either direction. `observed` is false for a residue in
// SEQRES with no coordinates.
export interface StructureResidue {
  structure: MappedStructure
  position: number
  observed: boolean
}

export interface RowResidue {
  rowName: string
  seqPos: number
}

/**
 * The coordinate system a row's residues are numbered in: residue 1 is
 * position `start` of the sequence `name`, as a reference row cut from
 * chrX starting at 146,993,531 is. The ruler, the tooltips and the Go to box
 * read it; every position a layer writes stays a residue of the row. See
 * docs/layers.md
 */
export interface RowCoordinates {
  row: string
  start: number
  name?: string
}

/**
 * One loaded document that the snapshot omits, and its size. `what` uses the
 * import form's names for the documents.
 */
export interface UnshareableData {
  what: 'alignment' | 'tree' | 'annotations' | 'row metadata' | 'data tracks'
  bytes: number
}

// Annotation is defined in msa-parsers. Downstream plugins' emitted
// declarations still name TidyDomainAnnotation.
export type { Annotation }
export type TidyDomainAnnotation = Annotation

// an annotation resolved to the visible column span it is drawn across.
// stackIndex is its position in its row's paint order; lane is the sub-row it
// occupies, out of the laneCount the row's overlaps need.
export interface DomainBand {
  annotation: Annotation
  startCol: number
  endCol: number
  stackIndex: number
  lane: number
  laneCount: number
}

/**
 * How a column-span highlight draws. `band` fills its columns across the
 * alignment, with its label in a box at the top. `bracket` outlines them and
 * draws a labeled bracket in a strip above the alignment, packed into lanes so
 * nested highlights stay apart, and leaves the residue colors unchanged.
 */
export type HighlightMark = 'band' | 'bracket'

/**
 * A persistent, labeled highlight. Coordinates are 1-based and inclusive, as
 * GFF's are. `row` makes `start`/`end` residues of that row; without it they
 * are alignment columns. `rows` marks whole rows instead.
 */
export interface Highlight {
  row?: string
  rows?: string[]
  start?: number
  end?: number
  label?: string
  color?: string
  mark?: HighlightMark
}

/**
 * A feature on one row as data, the JSON form of a GFF line: `start` and `end`
 * are residues of `row`, 1-based and inclusive. `name` is the key the legend,
 * the palette and the filter dialog group features by, `color` overrides the
 * palette and any scale, and a `strand` draws the span as an arrow. Every other
 * field is a column the top-level `encoding.color` and `encoding.text` can read.
 */
export interface Feature extends SpanSpec {
  row: string
}

/**
 * What the viewer draws over a clade. `band` fills the rows behind it, across
 * the tree and the alignment. `bracket` draws a bar and the clade's `label` in
 * the gutter right of the tip labels.
 */
export type CladeMark = 'band' | 'bracket'

/**
 * Which way a clade's label reads. Unset, it reads across the rows and turns
 * on its side only on a clade shorter than the font; `up` runs it up the bar
 * at any height, so the gutter holds one line of text rather than the widest
 * label.
 */
export type LabelDirection = 'up'

/**
 * What the viewer does to a clade's node at load: `collapse` adds it to the
 * collapsed list, `focus` makes it the subtree in focus, and `rotate` adds it
 * to the rotated nodes.
 */
export type CladeOp = 'collapse' | 'focus' | 'rotate'

/**
 * The order each node's children draw in, top to bottom. `branchLength` puts
 * the shortest branch first, `input` keeps the file's order, `ladderize` puts
 * the clade with the fewest tips first, so the deep clades step down toward
 * the bottom, and `ladderizeReverse` puts the one with the most tips first.
 */
export type TreeOrder =
  | 'branchLength'
  | 'input'
  | 'ladderize'
  | 'ladderizeReverse'

/**
 * Where the tree is rooted: `midpoint` halfway along the longest path between
 * two tips, and `{outgroup}` on the branch above those tips' most recent common
 * ancestor, or above the rest of the tips' where the outgroup straddles the
 * root the file gives.
 */
export type TreeRoot = 'midpoint' | { outgroup: string[] }

/**
 * A clade of the tree, the mark drawn over it and the op applied to its node.
 * `mrca` names tips whose most recent common ancestor is the clade; `range`
 * names the first and last tip of a run in display order, in either order.
 * `tips` is the leaf count the producer measured, and a clade that resolves to
 * a different count is dropped. `label` names the clade beside a bracket, and
 * a band carrying one draws the label without the bar, and `labelDirection`
 * says which way it reads. An `op` needs the node
 * an `mrca` names, so a `range` record takes only a `mark`. A record may carry
 * both, which draws the mark over the clade the op changes. See docs/layers.md
 */
export interface Clade {
  mrca?: string[]
  range?: [string, string]
  tips: number
  mark?: CladeMark
  op?: CladeOp
  color?: string
  label?: string
  labelDirection?: LabelDirection
}

/** A test a row's `rowData` field passes; see `FieldPredicate` */
export type RowFilter = FieldPredicate

/** a sort key over a `rowData` field, ascending unless `order` says not */
export interface RowSortKey {
  field: string
  order?: 'ascending' | 'descending'
}

/**
 * An entry of `rows.sort`: a row's name, and the named rows lead in the order
 * listed, or a sort key over a `rowData` field, which orders the rest
 */
export type RowSort = string | RowSortKey

/**
 * Bands of rows by a `rowData` field, each labelled with its value. `sort`
 * lists the values whose bands come first, and `labelDirection` which way the
 * labels read, as a clade's does.
 */
export interface RowFacet {
  field: string
  sort?: string[]
  labelDirection?: LabelDirection
}

/** `facet` as written, where a field name is shorthand for `{ field }` */
export type FacetSpec = string | RowFacet

/** the tree beside the rows: the order its children draw in, and its root */
export interface RowTree {
  order?: TreeOrder
  root?: TreeRoot
}

/**
 * The row axis: `filter` keeps the rows passing every test, `sort` names the
 * rows that lead and the `rowData` fields that order the rest, `color` washes
 * each row across the tree gutter and the alignment, and `tree` sets the
 * tree's child order and root. See docs/layers.md
 */
export interface Rows {
  filter?: RowFilter[]
  sort?: RowSort[]
  color?: PartColor
  tree?: RowTree
}

/**
 * A Clade resolved to the rows it covers, with its fill color settled. `color`
 * is the band fill; `markColor` is the producer's own color for a bracket
 * bar and its label, unset where the theme's text color stands. `nodeId` is the
 * node an `mrca` resolved to, which the `op` applies to, and a `range` record
 * has none.
 */
export interface ResolvedClade {
  rows: [number, number]
  mark?: CladeMark
  op?: CladeOp
  color: string
  markColor?: string
  label?: string
  labelDirection?: LabelDirection
  nodeId?: string
}

/**
 * A span in Highlight coordinates: 1-based inclusive residues of `row`, or
 * columns of the file without it
 */
export interface Region {
  row?: string
  start: number
  end: number
}

/**
 * A block of the alignment the reader selected: columns `start` to `end` of the
 * file, 1-based and inclusive like a Highlight without a row, across the rows
 * `rows` names, or across every row where `rows` is absent.
 */
export interface MsaSelection {
  start: number
  end: number
  rows?: string[]
}

/**
 * An MsaSelection resolved to what is on screen: the visible columns it covers
 * and its rows as runs of consecutive row indices, top to bottom
 */
export interface ResolvedSelection {
  startCol: number
  endCol: number
  rowRuns: [number, number][]
}

/**
 * A cell of the alignment in the host's coordinates, 1-based like Highlight:
 * `column` counts every column of the file, hidden gappy ones included, and
 * `residue` counts the row's own letters, absent on a gap. `letter` is the
 * character in the cell, the gap character (`-` or `.`) on a gap. A pointer
 * over a track has a column and no row.
 */
export interface Cell {
  column: number
  row?: string
  residue?: number
  letter?: string
}

/** the alignment columns on screen, 1-based and inclusive */
export interface Viewport {
  startColumn: number
  endColumn: number
}

/**
 * A row table as a host passes it: fields per row name. A number or a boolean
 * reads as its string, the way a GFF value does, and the viewer leaves out any
 * other value. See docs/layers.md
 */
export type RowDataInput = Record<
  string,
  Record<string, string | number | boolean | null>
>

/**
 * The color of a part the viewer always draws: a field read through a color
 * object, or one color as `{value}`. See docs/layers.md
 */
export type PartColor = ColorChannel | ColorValue

/** the tree overview: `show` draws it, `height` is its band's height in px */
export interface Overview {
  show?: boolean
  height?: number
}

/** the key over the alignment: `show: false` collapses it to its button */
export interface Legend {
  show?: boolean
}

export type LabelAlign = 'left' | 'right'

/**
 * The tip labels: `show` draws them, `align` sets them against the tree or
 * the alignment, `encoding.color` paints each label and `encoding.text` names
 * the `rowData` field it draws
 */
export interface Labels {
  show?: boolean
  align?: LabelAlign
  encoding?: { color?: PartColor; text?: FieldChannel }
}

/**
 * The edges of the tree: `show` draws them, `lengths` lays them out by their
 * branch lengths (false draws a cladogram), and `encoding.color` paints an
 * edge whose tips all share one value of a `rowData` field
 */
export interface Branches {
  show?: boolean
  lengths?: boolean
  encoding?: { color?: PartColor }
}

/** the label a Newick file gives an internal node, drawn while `show` is on */
export interface NodeLabels {
  show?: boolean
}

/**
 * The internal nodes of the tree: `show` draws the bubble on each node,
 * `labels` the label the Newick file gives it, and `encoding.color` fills the
 * bubble from the node's `support` field
 */
export interface Nodes {
  show?: boolean
  labels?: NodeLabels
  encoding?: { color?: PartColor }
}

/**
 * A value of a field the reader turned off in a legend, jbrowse-components'
 * ADR-246. It applies wherever a categorical scale reads `field`: a row's
 * marks draw unpainted, and a feature leaves the overlay, the panels and the
 * tracks.
 */
export interface HiddenCategory {
  field: string
  value: string
}

/** a part's field color with its scale resolved against the values in its table */
export type ResolvedPartColor = { field: string } & SharedScale

/** a Highlight resolved to visible column indices and row indices */
export interface ResolvedHighlight {
  startCol?: number
  endCol?: number
  rowIndices: number[]
  label?: string
  color?: string
  row?: string
  start?: number
  end?: number
  mark: HighlightMark
  // set by host code through applyHighlight, outside the snapshot
  transient: boolean
  // the same for the same record across recomputes, which a position in the
  // list is not once a span lands on hidden columns
  key: string
}

export interface Node {
  children?: Node[]
  name?: string
}

export interface NodeWithIds {
  id: string
  name: string
  children: NodeWithIds[]
  length?: number
  noTree?: boolean
}
