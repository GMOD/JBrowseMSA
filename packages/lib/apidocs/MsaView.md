---
id: msaview
title: MsaView
---

Note: this document is automatically generated from @jbrowse/mobx-state-tree
objects in our source code.

## Links

- [Source code](https://github.com/GMOD/JBrowseMSA/blob/main/packages/lib/src/model.ts)
- [Embedding guide](https://gmod.org/JBrowseMSA/embedding) — how to use this
  model in React, HTML, and R
- [User guide](https://gmod.org/JBrowseMSA/guide) — a tour of the viewer

## Example usage

```js
import { MSAModelF } from 'react-msaview'
import { types } from '@jbrowse/mobx-state-tree'

const RootModel = types.model({ view: types.optional(MSAModelF(), {}) })
const root = RootModel.create({})
root.view.setData({ msa: '>seq1\nACGT\n>seq2\nACGT' })
```

`maxInlineSnapshotBytes` is the largest pasted or local document, and the
largest data track, the snapshot keeps; a larger one stays in the live model and
`unshareableData` names it, measured against the same limit. The standalone app,
whose links carry the snapshot in the URL fragment, raises it. A host that
rebuilds the documents itself declares that through `hostRestoresData`, which
empties `unshareableData` at any limit: jbrowse-plugin-tview sets the limit to 0
and rebuilds the alignment from reads.

`defaults` replaces the library's default for each property it names, so a
snapshot leaves out the host's default and keeps any other value, the library's
own included. `resetZoom`, `fit` and the zoom detent read the `colWidth` and
`rowHeight` given here. A `residues` default is the `residues` a snapshot
leaving it out draws, and a `residues` writing no `encoding` draws the
default's, so on a host whose cells keep a nucleotide scheme under every mark a
view hands the cells to the marks with `residues: {encoding: {fill: {}}}`, a
fill reading `feature`. A `tracks` default says which tracks start shown, so a
host whose rows have genome coordinates starts with `position-ruler` shown.

## Overview

The main MSAView state model. Holds the loaded alignment, tree, and optional
overlay annotations, plus all display state (color scheme, zoom, scroll,
collapsed clades). It composes in members from `DialogQueueSessionMixin`,
`Tree`, and `MSAModel` (see Inherited members below). Data is loaded reactively
from the `msaFilehandle` / `treeFilehandle` / `gffFilehandle` properties, or set
directly with `setData`. Most state is persisted into the shareable URL.

## Inherited members

This model composes the ones below. Each member links to its docs on the page
that declares it.

### From [DialogQueueSessionMixin](./DialogQueueSessionMixin.md)

**Getters:**
[DialogComponent](./DialogQueueSessionMixin.md#getter-dialogcomponent),
[DialogProps](./DialogQueueSessionMixin.md#getter-dialogprops)

**Actions:**
[removeActiveDialog](./DialogQueueSessionMixin.md#action-removeactivedialog),
[queueDialog](./DialogQueueSessionMixin.md#action-queuedialog)

### From [Tree](./Tree.md)

**Properties:** [treeAreaWidth](./Tree.md#property-treeareawidth),
[treeWidth](./Tree.md#property-treewidth),
[overview](./Tree.md#property-overview)

**Getters:** [overviewShown](./Tree.md#getter-overviewshown),
[overviewHeight](./Tree.md#getter-overviewheight)

**Actions:** [setTreeAreaWidth](./Tree.md#action-settreeareawidth),
[setTreeWidth](./Tree.md#action-settreewidth),
[setOverviewShown](./Tree.md#action-setoverviewshown)

### From [MSAModel](./MSAModel.md)

**Properties:** [residues](./MSAModel.md#property-residues),
[showColumnStats](./MSAModel.md#property-showcolumnstats),
[msaFormat](./MSAModel.md#property-msaformat)

**Getters:** [defaultCellsFilledBy](./MSAModel.md#getter-defaultcellsfilledby)

**Actions:** [setResidues](./MSAModel.md#action-setresidues),
[setShowColumnStats](./MSAModel.md#action-setshowcolumnstats),
[setMSAFormat](./MSAModel.md#action-setmsaformat)

### MsaView - Properties

#### property: allowedGappyness

```ts
allowedGappyness: stripDefault(types.number, 100)
```

#### property: branches

the tree's edges: `encoding.color` paints an edge whose tips all share one value
of a `rowData` field. See docs/layers.md

```ts
branches: lifted<Branches | undefined>(liftPart)
```

#### property: clades

clades of the tree with a mark drawn over them or an op applied to their node.
`mrca` names tips whose common ancestor is the clade, or `range` its first and
last tip in display order, and `tips` is the leaf count the producer measured.
`mark` is `band` or `bracket`, and `op` is `collapse`, `focus` or `rotate`. See
docs/layers.md

```ts
clades: stripDefault(types.array(lifted<Clade>(liftClade)), [])
```

#### property: cladesSeeded

whether the clades' `collapse`, `focus` and `rotate` ops have seeded
`collapsed`, `showOnly` and `rotated`, so a restored snapshot keeps what the
reader changed after the seeding

```ts
cladesSeeded: stripDefault(types.boolean, false)
```

#### property: collapsed

array of tree parent nodes that are 'collapsed' (all children are hidden)

```ts
collapsed: stripDefault(types.array(types.string), [])
```

#### property: columnTracks

tracks supplied as data: per-column values drawn as bars, or a per-column string
drawn as a text track. See docs/layers.md

```ts
columnTracks: stripDefault(
    types.array(lifted<ColumnTrackSpec>(liftColumnTrack)),
    [],
  )
```

#### property: colWidth

width of columns, px

```ts
colWidth: stripDefault(
    types.number,
    defaults.colWidth ?? 12,
  )
```

#### property: consensusInGaps

in a column where the `relativeTo` row has a gap, draw a residue matching the
column's consensus as a dot on a tinted cell, so an insertion most rows share
reads as one band and the residues that differ inside it keep their color

```ts
consensusInGaps: stripDefault(
    types.boolean,
    defaults.consensusInGaps ?? false,
  )
```

#### property: currentAlignment

```ts
currentAlignment: stripDefault(types.number, 0)
```

#### property: data

data from the loaded tree/msa/treeMetadata, generally loaded by autorun

```ts
data: types.optional(DataModelF(maxInlineSnapshotBytes), {})
```

#### property: embeddedMode

shortens the toolbar for a host with little room, such as a JBrowse view: File,
View, Tools and Help become one menu, Settings an icon, and reset zoom and zoom
on scroll stay in View → Zoom

```ts
embeddedMode: stripDefault(types.boolean, false)
```

#### property: encoding

what every feature mark, features panel and features track reads where it names
none: `color`, a field of the feature table through a color object or one color
as `{value}`, and `text: {field}`, the field drawn inside each span. See
docs/layers.md

```ts
encoding: lifted<FeatureEncodingSpec | undefined>(liftFeatureEncoding)
```

#### property: facet

bands of rows under a label per value of a `rowData` field, `{field, sort?}`,
where `sort` lists the values whose bands lead. A field name is shorthand for
`{field}`. See docs/layers.md

```ts
facet: types.frozen<RowFacet | undefined>()
```

#### property: features

features on the rows as data, `{row, start, end, name, ...}` in residues of each
row, drawn with the GFF's annotations. Persists in the snapshot and the URL.

```ts
features: stripDefault(types.array(types.frozen<Feature>()), [])
```

#### property: gapsAsLines

draw each `-` gap as a thin line through the middle of its row, the way a genome
browser draws a deletion in a read; a `.` cell is left as it is

```ts
gapsAsLines: stripDefault(types.boolean, defaults.gapsAsLines ?? false)
```

#### property: gffFilehandle

filehandle object for a GFF file of overlay annotations

```ts
gffFilehandle: types.maybe(FileLocation)
```

#### property: height

height of the div containing the view, px

```ts
height: stripDefault(types.number, 550)
```

#### property: hiddenCategories

the `{field, value}` pairs the reader turned off by clicking a legend row, as
jbrowse-components' ADR-246 names them. A hide applies wherever an ordinal or
identity scale reads its field: the row marks that value colors draw unpainted,
and the features carrying it leave the overlay, the row panels and the tracks.
It waits, unapplied, while no such scale reads the field. The accession key's
rows toggle `turnedOffFeatures` instead, which the filter dialog writes. See
docs/layers.md

```ts
hiddenCategories: stripDefault(
    types.array(types.frozen<HiddenCategory>()),
    [],
  )
```

#### property: hideGaps

```ts
hideGaps: stripDefault(types.boolean, true)
```

#### property: highlights

labeled highlights in 1-based inclusive coordinates: a column span
`{start, end}`, a residue span `{row, start, end}` of a named row, or a row set
`{rows}`, each with an optional `label` and `color`. A span's `mark` is `band`
(the default) or `bracket`, a labeled bracket in the strip above the alignment.
Persists in the snapshot and the URL.

```ts
highlights: stripDefault(types.array(types.frozen<Highlight>()), [])
```

#### property: id

id of view, randomly generated if not provided

```ts
id: ElementId
```

#### property: keepReferenceColumns

hiding gappy columns keeps every column the `relativeTo` row has a residue in,
so only columns the reference lacks, such as rare insertions, are hidden

```ts
keepReferenceColumns: stripDefault(
    types.boolean,
    defaults.keepReferenceColumns ?? false,
  )
```

#### property: labels

the tip labels: `encoding.color` paints each label from a `rowData` field
through a color object, or in one color as `{value}`, and
`encoding.text: {field}` names the `rowData` field each label draws in place of
`genome`. See docs/layers.md

```ts
labels: lifted<Labels | undefined>(liftPart)
```

#### property: legend

the key floating over the top-right of the alignment, which lists every scale's
sections: `show: false` collapses it to its button, so a session or figure can
open with the residues it covers in view

```ts
legend: types.frozen<Legend | undefined>()
```

#### property: marks

the feature marks the alignment panel draws over its cells, in drawing order:
`{mark: "features", filter?, encoding?, height?, position?}` draws the spans of
the features passing every `filter`, over the row or, under `position: "pile"`,
in sub-rows. Unset draws one mark over every feature, and `[]` draws none. See
docs/layers.md

```ts
marks: lifted<AlignmentMarkSpec[] | undefined>(liftMarks)
```

#### property: msaFilehandle

filehandle object for the MSA (which could contain a tree e.g. with stockholm
files)

```ts
msaFilehandle: types.maybe(FileLocation)
```

#### property: nodes

the tree's internal nodes: `show` draws the bubble on each node, true by
default, `labels.show` the label the Newick file gives it, false by default, and
`encoding.color` fills the bubble from the node's `support` field. The nodes
stay clickable either way. See docs/layers.md

```ts
nodes: lifted<Nodes | undefined>(liftPart)
```

#### property: region

where the view opens, in `highlights` coordinates: `{row, start, end}` zooms
onto residues of that row and scrolls the row to the middle, `{start, end}`
zooms onto alignment columns. Applied once the alignment and any tree file have
loaded, then cleared, so a reloaded session keeps the reader's own scroll.

```ts
region: types.frozen<Region | undefined>()
```

#### property: relativeTo

```ts
relativeTo: types.maybe(types.string)
```

#### property: residueMappings

row-to-structure residue correspondence, computed outside the viewer (e.g. from
SIFTS). Matching by sequence equality places a tagged construct, a truncation or
a subsequence row on the wrong residue. See docs/layers.md

```ts
residueMappings: stripDefault(
    types.array(types.frozen<ResidueMapping>()),
    [],
  )
```

#### property: rotated

tree nodes whose children draw in reverse order, which is ggtree's `rotate`: the
same tree, with the clades on either side of the node swapped

```ts
rotated: stripDefault(types.array(types.string), [])
```

#### property: rowCoordinates

the coordinate system each row's residues are numbered in,
`{row, start, name?}`: residue 1 of `row` is position `start` of the sequence
`name`. The position ruler numbers the `relativeTo` row's, and the tooltips and
the Go to box read every row's. Layer positions stay residues of the row. See
docs/layers.md

```ts
rowCoordinates: stripDefault(
    types.array(types.frozen<RowCoordinates>()),
    [],
  )
```

#### property: rowHeight

height of each row, px

```ts
rowHeight: stripDefault(
    types.number,
    defaults.rowHeight ?? 16,
  )
```

#### property: rowPanels

panels drawn between the tree and the alignment:
`{mark: "rect", encoding: {color}, width?, name?}` fills one cell per row from a
`rowData` field,
`{mark: "features", coordinates, filter?, encoding?, transform?, width?, name?}`
draws the spans the GFF carries that pass every `filter` test,
`{mark: "bar" | "point", encoding: {x: {field, scale?}, color?}}` draws a
numeric field along an axis, and
`{mark: "text", encoding: {text: {field}, color?}}` prints a field. See
docs/layers.md

```ts
rowPanels: stripDefault(
    types.array(lifted<RowPanelSpec>(liftRowPanel)),
    [],
  )
```

#### property: rows

the row axis: `filter` keeps the rows passing every field predicate over
`rowData` (`equal`, `lt`, `lte`, `gt`, `gte`, `range`, `oneOf`, `valid`); `sort`
lists row names, which lead in that order, and `{field, order}` keys, which
order the rest where no tree does; and `tree: {order, root}` sets the order each
node's children draw in (`branchLength` by default, `input`, `ladderize` or
`ladderizeReverse`) and reroots the tree at the `midpoint` or on the branch
above an `{outgroup}`. Under a tree the named rows rotate each clade towards
them. See docs/layers.md

```ts
rows: lifted<Rows | undefined>(liftRows)
```

#### property: scrollX

scroll position, X-offset, px

```ts
scrollX: stripDefault(types.number, 0)
```

#### property: scrollY

scroll position, Y-offset, px

```ts
scrollY: stripDefault(types.number, 0)
```

#### property: scrollZoom

what a plain mouse wheel does without ctrl held: `false` scrolls, and an axis,
`both`, `horizontal` or `vertical`, zooms the cell dimensions it names, which
ctrl+wheel then zooms too

```ts
scrollZoom: stripDefault(
    types.union(
      types.literal(false),
      types.enumeration('ScrollZoomAxis', [...scrollZoomAxes]),
    ),
    false,
  )
```

#### property: selection

the block the reader selected: `{start, end}` columns of the file, 1-based
inclusive like a column highlight, and `rows` by name, every row where absent.
Undefined until something is selected, so a view without one adds nothing to the
shared URL.

```ts
selection: types.frozen<MsaSelection | undefined>()
```

#### property: showDomains

```ts
showDomains: stripDefault(types.boolean, true)
```

#### property: showOnly

focus on particular subtree

```ts
showOnly: types.maybe(types.string)
```

#### property: snapshotInput

the top-level keys the loaded snapshot wrote and notes on a retired key written
beside its 13.0 spelling, set as the model reads a snapshot and left out of the
one it writes, so `dataWarnings` can name a key no property reads

```ts
snapshotInput: types.frozen<SnapshotInput | undefined>()
```

#### property: tracks

the user's choices per track, keyed by track id: `show`, and `height` in px for
a track a divider resizes. A track's own default answers for a member left out
(`defaultHiddenTracks` or the host's `defaults.tracks` for `show`,
`defaultTrackHeights` for `height`), and an entry holding neither is dropped, so
an untouched viewer adds nothing to the shared URL.

```ts
tracks: stripDefault(types.map(TrackStateModel), {})
```

#### property: treeFilehandle

filehandle object for the tree

```ts
treeFilehandle: types.maybe(FileLocation)
```

#### property: treeMetadataFilehandle

filehandle object for tree metadata

```ts
treeMetadataFilehandle: types.maybe(FileLocation)
```

#### property: trimToSelection

hide every column outside `selection`, the way `hideGaps` hides the gappy ones.
Without a selection every column shows.

```ts
trimToSelection: stripDefault(types.boolean, false)
```

#### property: turnedOffFeatures

the user's departures from each annotation accession's default, keyed by
accession with the value meaning "off". An untouched accession is absent and
takes its default, so the shared URL grows only with the user's filters

```ts
turnedOffFeatures: stripDefault(types.map(types.boolean), {})
```

#### property: type

hardcoded view type

```ts
type: types.literal('MsaView')
```

### MsaView - Volatiles

#### volatile: annotations

overlay annotations drawn on the alignment. InterProScan JSON, GFF and user
uploads all convert to this flat list

```ts
annotations: [] as Annotation[]
```

#### volatile: availableHeight

the height a host that fills its container measures, px. While set it replaces
`height`, stays out of the snapshot, and hides the drag handle

```ts
availableHeight: undefined as number | undefined
```

#### volatile: blockSize

size of blocks of content to be drawn, px

```ts
blockSize: 500
```

#### volatile: clickedGlobalCol

the clicked column of the file, 0-based, which hiding columns leaves alone

```ts
clickedGlobalCol: undefined as number | undefined
```

#### volatile: clickedRowId

id of the clicked row's leaf, which a sort or a collapse leaves alone

```ts
clickedRowId: undefined as string | undefined
```

#### volatile: dismissedWarnings

derived warnings the user dismissed, which stay hidden while the data behind
them holds

```ts
dismissedWarnings: [] as string[]
```

#### volatile: error

```ts
error: undefined as unknown
```

#### volatile: fontLoads

the count of webfont loads finished while `text` names a family, which
`fontFace` reads so the measures and canvases run again

```ts
fontLoads: 0
```

#### volatile: headerHeight

```ts
headerHeight: 0
```

#### volatile: heldTrimSpan

the trimmed file columns a drag holds still, see `setHeldTrimSpan`

```ts
heldTrimSpan: undefined as { start: number; end: number } | undefined
```

#### volatile: hideHeader

leaves the toolbar out, for a host drawing its own controls. Kept out of the
snapshot so a link opened in the full app shows the toolbar.

```ts
hideHeader: false
```

#### volatile: highlightedColumns

array of column indices to highlight

```ts
highlightedColumns: undefined as number[] | undefined
```

#### volatile: highResScaleFactor

canvas scale factor, from the device pixel ratio

```ts
highResScaleFactor:
  typeof window === 'undefined' ? 1 : window.devicePixelRatio
```

#### volatile: hostCarriesData

set by a host that restores the loaded documents itself, such as a jbrowse
session or a page that refetches them. `unshareableData` then reports nothing

```ts
hostCarriesData: false
```

#### volatile: hoveredHighlight

`key` of the highlight whose bracket the pointer is over

```ts
hoveredHighlight: undefined as string | undefined
```

#### volatile: hoveredTreeNode

the currently hovered tree node ID and its descendant leaf names

```ts
hoveredTreeNode: undefined as
  | { nodeId: string; descendantNames: string[] }
  | undefined
```

#### volatile: importForm

shows the import form while the view has no data. MSAViewer turns it off, since
its host supplies the data and the form is the demo app's

```ts
importForm: true
```

#### volatile: loadingMSA

```ts
loadingMSA: false
```

#### volatile: loadingTree

```ts
loadingTree: false
```

#### volatile: loadWarnings

non-fatal load problems: an optional layer that failed to load, an overlay that
failed to parse. `error` replaces the view and is for the alignment itself.
`warnings` adds the ones derived from the data

```ts
loadWarnings: [] as string[]
```

#### volatile: marginLeft

```ts
marginLeft: 20
```

#### volatile: minimapHeight

```ts
minimapHeight: 32
```

#### volatile: mouseCol

the currently mouse-hovered column

```ts
mouseCol: undefined as number | undefined
```

#### volatile: mouseRow

the currently mouse-hovered row

```ts
mouseRow: undefined as number | undefined
```

#### volatile: resetCount

bumped by reset(). The error boundary above the view uses it as its key, since
the boundary keeps its caught error until remounted

```ts
resetCount: 0
```

#### volatile: resizeHandleWidth

thickness of the dividers, between the tree and the alignment and under the
view, px

```ts
resizeHandleWidth: 5
```

#### volatile: settingsOpen

whether the settings panel is open, see `settingsDocked`

```ts
settingsOpen: false
```

#### volatile: status

```ts
status: undefined as { msg: string; onCancel?: () => void } | undefined
```

#### volatile: text

the text style, seeded from `defaults.text`; never in a snapshot

```ts
text: defaults.text
```

#### volatile: trackLabelsShown

whether each track's name and buttons show beside it; a figure leaves them out

```ts
trackLabelsShown: true
```

#### volatile: transientHighlights

transient highlights keyed by owner, so a structure viewer's hover and a genome
view's hover each clear only their own. Not persisted.

```ts
transientHighlights: {} as Record<string, Highlight[]>
```

#### volatile: volatileWidth

```ts
volatileWidth: undefined as number | undefined
```

#### volatile: zoomHeld

the log scale a wheel zoom has gathered against the detent at the default column
width and row height, per axis

```ts
zoomHeld: { col: 0, row: 0 }
```

#### volatile: zoomSnapshot

the cell size and block grid the alignment last drew at, held from a wheel-zoom
frame until the gesture settles. MSACanvas stretches those blocks to the current
cell size with one CSS transform

```ts
zoomSnapshot: undefined as ZoomSnapshot | undefined
```

### MsaView - Getters

#### getter: activeHiddenCategories

the values `hiddenCategories` hides, by table and field, for the fields an
ordinal or identity scale in that table reads

```ts
activeHiddenCategories: HiddenValues
```

#### getter: actuallyShowDomains

```ts
actuallyShowDomains: boolean
```

#### getter: adapterTrackModels

```ts
adapterTrackModels: BasicTrack[]
```

#### getter: alignmentMarks

the marks the alignment panel draws: one over every feature while `marks` is
unset, else each `features` record with the height and filters `markProblems`
refuses left out

```ts
alignmentMarks: AlignmentMark[]
```

#### getter: alignmentNames

```ts
alignmentNames: string[]
```

#### getter: allAnnotations

the annotations the overlay, the legend and the feature marks draw: the GFF's,
the `features` layer's, then the file's own per-row lines

```ts
allAnnotations: Annotation[]
```

#### getter: allBranchesLength0

```ts
allBranchesLength0: boolean
```

#### getter: allTracks

every track the view offers, shown or hidden

```ts
allTracks: BasicTrack[]
```

#### getter: alphabetMaxBits

The information content of a fully conserved column, in bits, which depends on
the alphabet. Both the entropy ceiling `conservation` normalizes against and the
y-axis ceiling of the sequence logo track.

```ts
alphabetMaxBits: number
```

#### getter: arrangedHierarchy

`arrangedTree` as a hierarchy, every clade expanded and none in focus, which the
facet bands resolve against

```ts
arrangedHierarchy: HierarchyNode<NodeWithIds>
```

#### getter: arrangedTree

the tree the rows follow: `filteredTree`, with the rows of a file with no tree
put in `rows.sort` and `facet` order. A filter keeping no row is left unapplied,
and `dataWarnings` names it.

```ts
arrangedTree: NodeWithIds
```

#### getter: basePairTrackModels

the consensus secondary structure as a track, when there is one. A separate
getter keeps the object stable across zoom, so its canvas does not redraw

```ts
basePairTrackModels: BasicTrack[]
```

#### getter: blanks

the hidden columns, ascending: the gappy ones `hideGaps` hides and those outside
the selection `trimToSelection` hides. Every conversion between file and visible
columns reads this one list.

```ts
blanks: number[]
```

#### getter: blocks2d

```ts
blocks2d: (readonly [number, number])[]
```

#### getter: blocksX

```ts
blocksX: number[]
```

#### getter: blocksY

```ts
blocksY: number[]
```

#### getter: branchColors

the color `branches.encoding.color` gives each tree edge, by the node id at the
edge's far end, or undefined where it is unset. A node takes the field value its
tips agree on, so a clade of one value colors down from where it splits off, and
a node whose tips disagree or whose value has no color is absent and draws in
the default color. A `{value}` paints every edge.

The pass runs over the whole tree, never `root`, so a collapsed or focused clade
keeps the color the full tree gives it.

```ts
branchColors: Map<string, string> | undefined
```

#### getter: branchColorScale

the scale `branches.encoding.color` reads `rowData` through

```ts
branchColorScale: ResolvedPartColor | undefined
```

#### getter: branchesShown

whether the tree's edges draw, `branches.show`, true where it is unset; false
leaves a labels-only gutter

```ts
branchesShown: boolean
```

#### getter: branchLengths

whether the edges are laid out by their branch lengths, `branches.lengths`, true
where it is unset; false draws a cladogram

```ts
branchLengths: boolean
```

#### getter: branchLengthsEffective

effective branchLengths accounting for allBranchesLength0

```ts
branchLengthsEffective: boolean
```

#### getter: categoricalDomainTypes

categorical feature types (InterPro domains and the like) that each get their
own color and a legend entry

```ts
categoricalDomainTypes: Annotation[]
```

#### getter: categoryFields

the fields each ordinal or identity scale reads, keyed by declaration as
`resolvedScales` is: a click on a row of its legend hides that value in every
one of them

```ts
categoryFields: Map<string, string[]>
```

#### getter: cellsFilledBy

what colors the alignment's cells: the residues' `fill`, the feature marks
covering them, or nothing. The marks take the cells while `fill` reads `feature`
and one draws a feature, so a file whose annotations all start hidden keeps its
residue colors. `requestedCellsFilledBy` reads what `residues` asks for

```ts
cellsFilledBy: CellsFilledBy
```

#### getter: cladeGutterWidth

the pixel column reserved at the right of the tree area for the bracket mark,
which the tip labels and the tree itself stay clear of. Zero where no clade
draws a bar or a label.

```ts
cladeGutterWidth: number
```

#### getter: clickedCell

the cell a click pinned. Public API: MSAViewer's onCellClick reports it.

```ts
clickedCell: Cell | undefined
```

#### getter: colClustalX

Pre-computed ClustalX colors per column. Returns a map of letter -> color for
each column. ref http://www.jalview.org/help/html/colourSchemes/clustal.html

```ts
colClustalX: Record<string, string>[]
```

#### getter: colConsensus

Pre-computed consensus letter and percent identity color per column. Used by
percent_identity_dynamic color scheme.

```ts
colConsensus: { letter: string; color: string | undefined; }[]
```

#### getter: colorRecordProblems

each color record with its declaration key and the problems its color object
has, checked once for `scaleProblems` and the legend notes both

```ts
colorRecordProblems: { record: string; key: string; problems: ScaleProblem[]; }[]
```

#### getter: colorRecords

every record that reads a field through a color object: the `labels`, `rows`,
`branches` and `nodes` colors and the top-level `encoding.color`, each rect
panel's `color`, each features panel's, features track's or alignment mark's
`color` naming a field, each bar, point or text panel's `color`, and each other
column track's `encoding.color` reading the track's own values, with where it
sits in the snapshot and the table its field is read from. A features track
naming no color reads its spans through the top-level `encoding.color`, under
that record.

```ts
colorRecords: ColorRecord[]
```

#### getter: colorScheme

the color per residue letter of the channel the cells take, else of the
letters', which the sequence logo and the reference row draw

```ts
colorScheme: Record<string, string>
```

#### getter: colSimilarity

Pre-computed similarity shades per column, for blosum62_dynamic. Returns a map
of letter -> color for each column. Amino acids shade by BLOSUM62 similarity to
the rest of the column, and an alignment of nucleotides by identity, since the
matrix names amino acids.

```ts
colSimilarity: Record<string, string>[]
```

#### getter: colStats

`fileColumnCounts` over the visible columns

```ts
colStats: ColumnCounts
```

#### getter: columns

```ts
columns: Map<string, string>
```

#### getter: columns2d

```ts
columns2d: string[]
```

#### getter: columnTrackColors

each bar, rect, text and link track's colors, keyed by track id, for the tracks
whose `encoding.color` or `color` sets them: the shared scale its values read
through, if any, `colorOf` over a value, the color of each visible column's bar
or rect cell, and a text track's color per upper-case character. A value hidden
through the legend paints nothing, and `hiddenColumns` marks the columns holding
one. An identity scale paints each value that names a color. An arc's own
`color` wins over the scale at draw time.

```ts
columnTrackColors: Map<…>
```

#### getter: columnTrackContent

a data track's values, string, arcs or spans, projected from its row's residues
onto alignment columns when it names a row, and onto the visible columns when
gappy ones are hidden. A bar or rect track's `raw` holds its numbers, undefined
where it has none, and a bar's `values` the fraction of the track's height each
draws at through `encoding.y.scale`

```ts
columnTrackContent: Map<string, { values?: number[] | undefined; raw?: (number | undefined)[] | undefined; data?: string | undefined; arcs?: Arc[] | undefined; spans?: ColumnSpan[] | undefined; }>
```

#### getter: columnTrackModels

```ts
columnTrackModels: BasicTrack[]
```

#### getter: computedTrackModels

the tracks computed from the alignment; they depend on their heights and the
alphabet, not on zoom

```ts
computedTrackModels: BasicTrack[]
```

#### getter: conservation

Conservation score per column using Shannon entropy (biojs-msa style).
Conservation = (1 - H/Hmax) * (1 - gapFraction) Returns values 0-1 where 1 =
fully conserved, 0 = no conservation.

```ts
conservation: number[]
```

#### getter: coordinateRuler

the position ruler's ticks and widest label in the `relativeTo` row's
coordinates, undefined where that row has none

```ts
coordinateRuler: { ticks: RulerTick[]; labelWidth: number; } | undefined
```

#### getter: dataInitialized

```ts
dataInitialized: boolean
```

#### getter: dataWarnings

warnings that follow from the loaded data and clear when it changes. A GFF whose
first column names rows of some other alignment parses without error and draws
nothing, and a tree whose names are not the alignment's leaves rows out. A
top-level snapshot key no property reads, and a member of the `labels`,
`branches`, `nodes` or top-level `encoding` part, of `rows.color`, or of a
`rowPanels`, `columnTracks` or `clades` record the viewer does not read, are
listed too, a retired one under its 13.0 spelling, as are a mark drawn as tall
as the row over another mark's sub-rows (`hiddenMarkWarnings`) and a
`columnTracks` id another track has (`sharedTrackIdWarnings`)

```ts
dataWarnings: string[]
```

#### getter: domainBands

every filtered-on annotation resolved to the visible column span it is drawn
across, keyed by row name. Each row is ordered longest-first so a nested short
domain draws on top, and each band carries the lane the sub-row layout puts it
in. Resolved once here instead of per canvas block per redraw; the letter
renderer also reads the band colors to pick legible letter colors.

```ts
domainBands: Map<string, DomainBand[]>
```

#### getter: domainBandsByStart

the same bands ordered by start column, for left-to-right sweeps (the letter
renderer walks columns and needs the band covering each one)

```ts
domainBandsByStart: Map<string, DomainBand[]>
```

#### getter: domainLegendItems

the legend items of the accession palette, for the overlay and a features panel
that names no color scale

```ts
domainLegendItems: LegendItem[]
```

#### getter: domainUnderline

whether an alignment mark with no `height` draws each span as a bar under its
row in place of filling the row behind the letters: whenever the marks do not
fill the cells (`cellsFilledBy`), a filled box would paint over the residue
colors the user picked. With the letters too small to draw, the filled box is
the only thing left to read. A mark with `position: "pile"` draws sub-rows and
reads none of this.

```ts
domainUnderline: boolean
```

#### getter: drawnRowPanels

the `rowPanels` records whose `mark` a row panel draws, each with its place in
the list; a record of another mark draws nothing, and `dataWarnings` names it

```ts
drawnRowPanels: {…}[]
```

#### getter: effectiveHeight

availableHeight where a host fills its container, height otherwise

```ts
effectiveHeight: number
```

#### getter: effectiveTreeAreaWidth

the width of the area the tree and its labels draw in, px: treeAreaWidth where
set, the fit otherwise

```ts
effectiveTreeAreaWidth: number
```

#### getter: effectiveTreeWidth

the width of the tree, px: treeWidth where set, otherwise the tree area less the
label column, which a zoom hiding the labels gives to the tree

```ts
effectiveTreeWidth: number
```

#### getter: facetBandsNotClades

the labels of the facet bands whose rows are not one clade of the filtered tree,
which draw no bracket

```ts
facetBandsNotClades: string[]
```

#### getter: facetClades

one `bracket` clade per band of `facet`. Under a tree a band names its tips, and
draws only where they are one clade of the filtered tree; without one, the rows
stack by band, and a band names its first and last row.

```ts
facetClades: Clade[]
```

#### getter: featureAlignShifts

the shift an `align` transform gives each row, keyed by the feature name it
aligns on: the offset putting the first drawn feature of that name at zero,
whatever a panel's `filter` passes. A row carrying no such feature is absent,
and keeps its own origin.

```ts
featureAlignShifts: Map<string, Map<string, number>>
```

#### getter: featureColors

the fill and outline of every feature's span: its own GFF `color=` first, then
the top-level `encoding.color`, then the accession palette. Computed once per
change of the features, the encoding or the palette

```ts
featureColors: Map<Annotation, { fill: string; stroke: string; }>
```

#### getter: featureColorScale

the scale the top-level `encoding.color` reads the feature table through,
undefined where it names no field, which leaves each span its `{value}` or the
color its accession takes in `fillPalette`

```ts
featureColorScale: ResolvedPartColor | undefined
```

#### getter: featureLabels

the text the top-level `encoding.text` draws inside each span, undefined where
it is unset. A data channel, so it draws whether or not the residue letters do

```ts
featureLabels: Map<Annotation, string> | undefined
```

#### getter: featureTrackScales

each features track's fill and label per span, keyed by track id: a span's own
`color` first, then the track's `encoding.color`, else the top-level one: a
scale over one of its fields, or its `{value}`. The label is the track's
`encoding.text`, else the top-level one. Reads no cell size or hidden column, so
a zoom or a gap toggle reuses it.

```ts
featureTrackScales: Map<string, { readonly colors: Map<Annotation, { fill: string; stroke: string; }>; readonly labels: Map<Annotation, string> | undefined; readonly scale: SharedScale | undefined; }>
```

#### getter: fileColumnCounts

the residues and gaps of every column of the file over the displayed rows,
hidden columns included. `gappyColumns` reads which columns to hide from it, so
a change of the threshold or the trim counts nothing again

```ts
fileColumnCounts: ColumnCounts
```

#### getter: fillPalette

accession -> fill: segments alternate two shades, a domain takes a mid-light
color and a site a dark one, so a site's residues stand out on the domain around
them

```ts
fillPalette: { [x: string]: string; }
```

#### getter: filteredAnnotations

the annotations drawn: those the filter dialog leaves on, less those carrying a
value a legend click hid

```ts
filteredAnnotations: Annotation[]
```

#### getter: filteredTree

`tree` pruned to the tips `rows.filter` keeps, the whole tree where no filter is
set, and undefined where the filter keeps no tip. A test that does not read is
left out.

```ts
filteredTree: NodeWithIds | undefined
```

#### getter: fittedTreeAreaWidth

the tree area width while treeAreaWidth is undefined: the label column beside a
tree that widens with its depth, or the widest track name where that is wider,
up to maxTreeAreaShare of the view, or the room the row panels leave where there
is no alignment. Where that binds, the tree keeps minTreeWidth and the renderer
ellipsizes the labels

```ts
fittedTreeAreaWidth: number
```

#### getter: fontFace

the family the canvases and the measures use, sans-serif where `text` names
none, and `fontLoads`, so a reader runs again once a webfont arrives

```ts
fontFace: { family: string; loads: number; }
```

#### getter: fontFamily

the family `text` names, which the view root's DOM text takes, or undefined to
inherit the page's

```ts
fontFamily: string | undefined
```

#### getter: fontSize

```ts
fontSize: number
```

#### getter: gapConsensus

the letter a residue is read against in each visible column where the
`relativeTo` row has a gap and `consensusInGaps` is on: the column's commonest
residue, where at least two rows and more than half of its residues hold it,
else ''. Undefined when nothing is read that way.

```ts
gapConsensus: string[] | undefined
```

#### getter: gappyColumns

the columns `hideGaps` hides, ascending: those where at least `allowedGappyness`
percent of the displayed rows with a sequence have a gap, so at 100 the columns
holding only gaps. A collapsed clade and a tree tip the alignment lacks have no
sequence, and are not counted

```ts
gappyColumns: number[]
```

#### getter: header

```ts
header: Record<…> | { info: string; version: string | undefined; } | { General: Record<string, string[]>; Accessions: { [k: string]: string; }; Dbxref: { [k: string]: string; }; }
```

#### getter: hiddenMarkWarnings

a note on each mark with `position: "overlap"` drawn as tall as the row after a
mark with `position: "pile"`, in the rows where both draw a feature: its spans
cover the sub-rows

```ts
hiddenMarkWarnings: string[]
```

#### getter: hiddenTipIds

the ids in `collapsed` that name a tip, whose row is hidden

```ts
hiddenTipIds: string[]
```

#### getter: hierarchy

the laid-out tree, with pixel positions on every node

```ts
hierarchy: HierarchyNode<NodeWithIds>
```

#### getter: highlightedColumnRuns

contiguous runs of `highlightedColumns`, so a run of highlighted columns draws
as one bordered band. Memoized because the overlay canvas redraws on every mouse
move.

```ts
highlightedColumnRuns: { start: number; end: number; }[]
```

#### getter: highlightTrackModels

the column-span highlights as labeled brackets, last so they sit against the
alignment their bands cross, in as many lanes as their labels need at the
current `colWidth`

```ts
highlightTrackModels: BasicTrack[]
```

#### getter: hostRestoresData

whether the host restores the loaded documents outside the snapshot. When true,
`unshareableData` is empty.

A simple host sets `hostCarriesData`. A host where this depends on how the view
was opened overrides the getter in its own composed model's `.views` block;
jbrowse-plugin-msaview's indexed-location views refetch from a URL the session
holds, while its data-store views do not. `unshareableData` reads it off `self`,
so an override takes effect.

```ts
hostRestoresData: boolean
```

#### getter: hoveredCell

the cell under the pointer. Public API: MSAViewer's onCellHover reports it.

```ts
hoveredCell: Cell | undefined
```

#### getter: hoveredInsertion

Returns insertion info if mouse is hovering over an insertion indicator

```ts
hoveredInsertion: { rowName: string; col: number; letters: string; } | undefined
```

#### getter: hoveredRowIndices

row indices highlighted by the current tree hover (a hovered internal node
highlights every tip below it). Shared by the tree and MSA overlay canvases, via
the memoized name->index map.

```ts
hoveredRowIndices: number[]
```

#### getter: inputTree

the tree the file or the alignment gives, before `rows.tree.root`

```ts
inputTree: NodeWithIds
```

#### getter: insertionPositions

each row's residues in hidden gappy columns, as the visible column they fall
before and the letters. The columns a trim hides mark no insertion.

```ts
insertionPositions: Map<string, { pos: number; letters: string; }[]>
```

#### getter: isLoading

```ts
isLoading: boolean
```

#### getter: labelColors

the color `labels.encoding.color` gives each tip label, by row name. Undefined
where it is unset, which leaves the labels the theme's text color.

```ts
labelColors: Map<string, string> | undefined
```

#### getter: labelColorScale

the scale `labels.encoding.color` reads `rowData` through. Resolved once per
change of the row table or the part, never per row per frame, as are the other
parts' scales.

```ts
labelColorScale: ResolvedPartColor | undefined
```

#### getter: labelColumnWidth

the px the tip labels take across the tree area: the widest label at
labelFitFontSize and the gaps either side of it, or 0 with the labels off

```ts
labelColumnWidth: number
```

#### getter: labelField

the `rowData` field drawn as each tip's label: the one `labels.encoding.text`
names, else `genome`

```ts
labelField: string
```

#### getter: labelsAlign

the side the tip labels align to, `labels.align`, else the host's default, else
`left`

```ts
labelsAlign: LabelAlign
```

#### getter: labelsShown

whether the tip labels draw, `labels.show`, true where it is unset

```ts
labelsShown: boolean
```

#### getter: leaves

```ts
leaves: HierarchyNode<NodeWithIds>[]
```

#### getter: legends

the color keys drawn for this view, one section per scale, shared by the
on-screen legend overlay and the SVG export's reserved column. The domain
overlay produces the first, listing the top-level `encoding.color` scale where
it names a field, else the domain key over every accession a mark or a features
panel naming no fill draws. Every scale the `labels`, `rows`, `branches` or
`nodes` color, a row panel or a shown column track reads produces one more,
keyed by its declaration, so two parts or two rect panels declaring one scale
list it once, and rect panels over eight fields naming one `legend.title` list
one legend between them. A section's note is the first of its records'
`scaleProblems`, else the scale's own note. A `{value, name}` a drawn record
paints through lists one row of its color under `name`, in a section titled by
`legend.title` or else the panel's or track's `name`; records under one title
share the section, and a click on the row hides nothing.

```ts
legends: LegendSection[]
```

#### getter: legendShown

whether the key over the alignment is expanded, `legend.show`, true where it is
unset

```ts
legendShown: boolean
```

#### getter: lettersShown

whether the residue letters draw where they fit, `residues.letters.show`, true
where it is unset

```ts
lettersShown: boolean
```

#### getter: liftedSpellings

each 11.x or 12.x member the loaded snapshot wrote that the model read into its
13.0 spelling, `{from, to}`, such as
`{from: "treeOrder", to: "rows.tree.order"}` or
`{from: "marks[0].height", to: "marks[0].mark.height"}`. The viewer adds no
notice for one, so a host that tells its users reads this. A member written
beside its 13.0 spelling is left out, and `dataWarnings` names it

```ts
liftedSpellings: LiftedSpelling[]
```

#### getter: mappedStructures

the structures with usable mappings. A row can map onto several, such as an
experimental entry and a predicted model.

```ts
mappedStructures: { row: string; structure: MappedStructure; }[]
```

#### getter: markBands

each alignment mark's spans per row: a piled mark's out of `piledBands`, in the
lanes it shares with the other piled marks, and an overlapping mark's out of
`domainBands`

```ts
markBands: Map<string, DomainBand[]>[]
```

#### getter: markBandsByStart

each alignment mark's spans per row ordered by start column, for the letters
over a mark as tall as the row

```ts
markBandsByStart: Map<string, DomainBand[]>[]
```

#### getter: markDomainLegendItems

the rows of `domainLegendItems` for the accessions an alignment mark naming no
color draws: every one while such a mark has no filter

```ts
markDomainLegendItems: LegendItem[]
```

#### getter: markedBands

the bands some alignment mark draws, which the pointer hits; `domainBands`
itself while a mark has no filter

```ts
markedBands: Map<string, DomainBand[]>
```

#### getter: markFeatures

the features each of `alignmentMarks` draws, out of those drawn: the ones
passing every test of its `filter`

```ts
markFeatures: Annotation[][]
```

#### getter: markProblems

why a `marks` record draws other than it says: a `mark` the alignment panel does
not draw, a `height` of no pixels or a `band` outside (0, 1], a filter that does
not read, or a filter member that is not a test. The mark draws with the height
or filter left out, a filter applying its tests without a member that is not
one, and a record of another mark draws nothing.

```ts
markProblems: MarkProblem[]
```

#### getter: marksOverPiles

each `overlap` mark drawn after a `pile` mark, with the number of rows both draw
a feature in. Reads no cell size, so a zoom counts nothing again

```ts
marksOverPiles: { over: AlignmentMark; piled: AlignmentMark; rows: number; }[]
```

#### getter: markStyles

each alignment mark's fill per feature and its label channel, resolved as a
features panel resolves its own: the mark's `encoding.color`, else the top-level
`encoding.color`, else the accession palette, with a feature's own `color`
first, and its `encoding.text`, else the top-level `encoding.text`. A mark that
names neither reuses `featureColors` and `featureLabels`.

```ts
markStyles: { colors: Map<Annotation, { fill: string; stroke: string; }>; labels: Map<Annotation, string> | undefined; }[]
```

#### getter: maxDepthToLeaf

max topological depth to a tip, used to scale cladogram x-positions

```ts
maxDepthToLeaf: number
```

#### getter: maxScrollX

most-negative allowed scrollX, which keeps the last column in view

```ts
maxScrollX: number
```

#### getter: maxScrollY

most-negative allowed scrollY, which keeps the last row in view

```ts
maxScrollY: number
```

#### getter: maxTipLabelWidth

the widest tip label at labelFitFontSize, measured whether or not a zoom hides
the labels

```ts
maxTipLabelWidth: number
```

#### getter: mouseClickCol

the visible column a click pinned, undefined while that column is hidden

```ts
mouseClickCol: number | undefined
```

#### getter: mouseClickRow

the index of the row a click pinned, undefined while that row is not drawn

```ts
mouseClickRow: number | undefined
```

#### getter: mouseOverDomains

the features an alignment mark draws under the mouse, hit-tested against the
exact visible column span each box is drawn at (so it matches the overlay across
gaps)

```ts
mouseOverDomains: Annotation[]
```

#### getter: mouseOverHighlights

the column-span highlights over the hovered cell of the alignment

```ts
mouseOverHighlights: ResolvedHighlight[]
```

#### getter: mouseOverRowName

```ts
mouseOverRowName: string | undefined
```

#### getter: MSA

```ts
MSA: MSAParserType | null
```

#### getter: msaAreaHeight

the vertical space for alignment rows: the widget height less the header, the
top band and the tracks. Shared by blocksY, maxScrollY, the vertical scrollbar
and fitVertically.

```ts
msaAreaHeight: number
```

#### getter: msaAreaWidth

widget width minus the tree area and the row panels gives the space for the MSA

```ts
msaAreaWidth: number
```

#### getter: msaCanvasWidth

width of the alignment canvas: the msa area less the vertical scrollbar.
showHorizontalScrollbar must not read it, since that feeds msaAreaHeight ->
showVerticalScrollbar and would form a cycle

```ts
msaCanvasWidth: number
```

#### getter: nodeColors

the fill `nodes.encoding.color` gives each internal node's bubble, by node id,
or undefined where it is unset. A node with no label, or one whose value the
scale gives no color, keeps the plain bubble, and a `{value}` fills every
bubble. The pass runs over the whole tree, so a collapsed or focused clade keeps
its colors.

```ts
nodeColors: Map<string, string> | undefined
```

#### getter: nodeColorScale

the scale `nodes.encoding.color` reads the nodes' `support` through

```ts
nodeColorScale: ResolvedPartColor | undefined
```

#### getter: nodeLabelsShown

whether the label the Newick file gives each internal node draws,
`nodes.labels.show`, false where it is unset

```ts
nodeLabelsShown: boolean
```

#### getter: nodesShown

whether the bubble on each internal node draws, `nodes.show`, true where it is
unset

```ts
nodesShown: boolean
```

#### getter: noTree

```ts
noTree: boolean
```

#### getter: numColumns

```ts
numColumns: number
```

#### getter: numRows

number of rows on screen: the leaf count, which includes tree leaves with no
matching MSA row (drawn blank), unlike `rowSequences.length`.

```ts
numRows: number
```

#### getter: piledBands

the bands some mark with `position: "pile"` draws, packed into one set of lanes
per row between those marks; `domainBands` itself while one of them has no
filter

```ts
piledBands: Map<string, DomainBand[]>
```

#### getter: propertyConservation

Per-column conservation of physicochemical property class (amino acids only).
Surfaces conservative-substitution sites that identity-based conservation
misses. Empty for nucleotide alignments.

```ts
propertyConservation: number[]
```

#### getter: pxPerBranchLength

pixels per unit of branch length in the phylogram layout, 0 in cladogram mode.
The tree's scale bar uses it.

```ts
pxPerBranchLength: number
```

#### getter: rangeTipOrders

the tip orders a `range` clade counts its `tips` in: every tip as the whole tree
draws them, collapsed, hidden and out of focus included, and under `rows.filter`
the tips it keeps too

```ts
rangeTipOrders: string[][]
```

#### getter: referenceRowIndex

row index of the reference row (`relativeTo`), undefined when unset

```ts
referenceRowIndex: number | undefined
```

#### getter: referenceTrackModels

the reference row (`relativeTo`) repeated above the alignment, so it stays in
view while the rows compared against it scroll

```ts
referenceTrackModels: BasicTrack[]
```

#### getter: repeatedRowWarnings

a note on the sequences of the file left out because an earlier one has their
name, which for FASTA is the first word after the `>`

```ts
repeatedRowWarnings: string[]
```

#### getter: requestedCellsFilledBy

what `residues` asks to fill the cells, in the values `setCellsFilledBy` takes:
`marks` for a `fill` reading `feature`, `residues` for one reading `letter`, and
`none` where `color` alone is written. It holds `marks` while no mark draws a
feature, where `cellsFilledBy` reads `residues`, so a host's toggle reads it

```ts
requestedCellsFilledBy: CellsFilledBy
```

#### getter: residueChannel

the residue channel a host painting another view with the alignment's colors
reads: `fill` while it is written or implied, else `color`

```ts
residueChannel: ResidueChannelName
```

#### getter: residueMappingProblems

why each ignored residue mapping is ignored, so a host can tell a missing
structure from a mapping made against a different alignment.

```ts
residueMappingProblems: ResidueMappingProblem[]
```

#### getter: residueTables

the color per residue letter of each residue channel: the `domain` and `range`
where it lists letters, else the table its `scheme` names

```ts
residueTables: { fill: Record<string, string> | undefined; color: Record<string, string> | undefined; }
```

#### getter: resolvedClades

`clades` resolved to the rows each one covers. The tip names resolve against
`tree` rather than `root`, so a clade whose ancestor the user collapsed keeps
its rows. One leaf pass over the tree serves every clade. A `range` record names
no node, so an `op`, which needs one, drops it. The `facetClades` brackets
follow, resolved against `arrangedTree`.

```ts
resolvedClades: ResolvedClade[]
```

#### getter: resolvedHighlights

`highlights` projected onto what is on screen: residue spans go through the
named row's gap structure, column spans through the hidden-column list, and a
span that lands entirely on hidden columns is dropped. Row names that match no
row are ignored.

```ts
resolvedHighlights: ResolvedHighlight[]
```

#### getter: resolvedMarks

each alignment mark with its spans per row, its colors and its labels, in
drawing order

```ts
resolvedMarks: ResolvedMark[]
```

#### getter: resolvedResidues

each channel of `residues` in effect, `fill` and `color`, undefined where it
draws none: its `field`, the `scheme` name, the `letters` table its `domain` and
`range` give, and `dynamic`, the scheme name where it colors a cell from its
column's statistics. A channel naming no scheme takes the host's default one

```ts
resolvedResidues: { fill: {…} | undefined; color: { field: "feature" | "letter"; scheme: string; letters: { [k: string]: string; } | undefined; dynamic: string | undefined; } | undefined; }
```

#### getter: resolvedRowPanels

each row panel with its scale from `rowPanelScales` and its geometry: the pixel
column it draws in and, for a features panel, the spans per row. Resolved once
per change of those inputs, never per block per frame.

```ts
resolvedRowPanels: ResolvedRowPanel[]
```

#### getter: resolvedScales

every color object the parts, the row panels and the column tracks declare,
keyed by declaration (`declarationKey`) and resolved once over the union of the
values its records' fields take, so a value two rect panels share takes one
color in both. A feature field reads every feature loaded, so hiding a type in
the filter dialog leaves the rest in their colors, and its legend lists the
values of the drawn features. A column track reads its own values.

```ts
resolvedScales: Map<string, SharedScale>
```

#### getter: resolvedSelection

`selection` projected onto what is on screen, the way `resolvedHighlights`
projects a column span and a row set. A selection whose columns are all hidden,
or whose rows are all collapsed away or unknown, resolves to undefined.

```ts
resolvedSelection: ResolvedSelection | undefined
```

#### getter: root

```ts
root: HierarchyNode<NodeWithIds>
```

#### getter: rootToTipLength

branch-length extent of the displayed tree, root to farthest tip, in the tree's
own units

```ts
rootToTipLength: number
```

#### getter: rowAxis

`rows` with each member in the shape the viewer reads, a member of another shape
left out

```ts
rowAxis: Rows
```

#### getter: rowColor

`rows.color`, read apart from the rest of `rows`, so a change of the filter, the
sort or the tree leaves what reads the color as it is

```ts
rowColor: PartColor | undefined
```

#### getter: rowColors

the wash `rows.color` draws over each row, indexed by row, or undefined where it
is unset. The overlay draws these, so a wash stays out of the raster tile cache
and its keys.

```ts
rowColors: (string | undefined)[] | undefined
```

#### getter: rowColorScale

the scale `rows.color` reads `rowData` through

```ts
rowColorScale: ResolvedPartColor | undefined
```

#### getter: rowCoordinatesByRow

`rowCoordinates` keyed by row, the last record naming a row winning

```ts
rowCoordinatesByRow: Map<string, RowCoordinates>
```

#### getter: rowData

the row table: extra fields per row, keyed by row name, which the `labels`,
`rows`, `branches` and row panels read. It is stored as the JSON string
`data.treeMetadata`, the name that travels in existing links, so the inline size
limit and `treeMetadataFilehandle` cover it. The tree area fit reads it on every
layout, so a malformed user-supplied file returns {} instead of throwing out of
rendering, and every field is a string by the time a scale sorts it.

```ts
rowData: Record<string, Record<string, string> | undefined>
```

#### getter: rowFields

the field names the row table carries, sorted, for a producer or a UI choosing
one to encode

```ts
rowFields: string[]
```

#### getter: rowIndependentScales

the declarations no row-table or node-table record shares, resolved apart from
the rest, so a change of the row table or the tree leaves them and the feature
colors read through them as they are

```ts
rowIndependentScales: Map<string, SharedScale>
```

#### getter: rowMap

every sequence in the alignment, keyed by the alignment's own row names,
including rows a collapsed clade hides

```ts
rowMap: Map<string, string>
```

#### getter: rowNames

Returns the list of row (sequence) names in display order. Part of the public
API used by downstream consumers (e.g. jbrowse plugins).

```ts
rowNames: string[]
```

#### getter: rowNamesSet

```ts
rowNamesSet: Map<string, number>
```

#### getter: rowPanelScales

each row panel's scale resolved against the values its field takes, giving the
colors, labels and legend entries, and a bar or point panel's value scale. Reads
no cell size, so a zoom reuses it and the legends built from it.

```ts
rowPanelScales: RowPanelScale[]
```

#### getter: rowPanelsHeaderHeight

height of the band the row panel headers draw in, which is zero with no row
panels and leaves the top area as it was

```ts
rowPanelsHeaderHeight: number
```

#### getter: rowPanelsWidth

the pixel column the row panels occupy between the tree and the alignment, the
sum of each record's width

```ts
rowPanelsWidth: number
```

#### getter: rowPanelWidths

the width of each drawn row panel, a `fit` text panel's the widest of its texts
at the size it draws, plus its padding

```ts
rowPanelWidths: number[]
```

#### getter: rowSequences

each displayed row with an MSA row, as `[name, sequence]`

```ts
rowSequences: [string, string][]
```

#### getter: rowsWarnings

what `rows` and `facet` ask for and the view does not draw: a filter test that
does not read, a member it leaves out or an `equal` beside `oneOf`
(`predicateNotices`), a filter keeping no row, a row name in `rows.sort` that
names no row, field keys in `rows.sort` under a tree, an unknown
`rows.tree.order`, and facet bands that are not clades of the tree

```ts
rowsWarnings: string[]
```

#### getter: rowTableKeys

the declaration keys a row-table or node-table record reads through

```ts
rowTableKeys: Set<string>
```

#### getter: scaleProblemNotes

the first problem of each declaration's records, keyed as `resolvedScales` is,
for its legend section's note

```ts
scaleProblemNotes: Map<string, string>
```

#### getter: scaleProblems

why a record's color object draws other than it says, per record: a `domainMax`
below its `domainMin`, a threshold whose cuts are unsorted or whose `range` is
not one longer, a `domainQuantile` outside 0.5 to 1, `names` of the wrong
length, a `scheme` no table holds, `unknown` or `invalid` where nothing reads
them, and a member of `scale` or `legend` the viewer does not read. A bar or
point panel's value scale lists its ends' problems under
`rowPanels[i].encoding.x`, and a bar track's under `columnTracks[i].encoding.y`.
The viewer draws what it can, and the scale's legend notes the first problem.

```ts
scaleProblems: RecordScaleProblem[]
```

#### getter: secondaryStructureArcs

the base pairs of the consensus secondary structure, as arcs, in visible column
space. The full string is parsed so hidden columns keep their partners, and an
end in a hidden column moves to its visible neighbor, as a column track's arc
does. A pair whose ends meet once the columns between them are hidden draws
nothing

```ts
secondaryStructureArcs: Arc[] | undefined
```

#### getter: secondaryStructureConsensus

```ts
secondaryStructureConsensus: string | undefined
```

#### getter: segmentDomainTypes

ordinal segment types (exons etc.), ordered by sequence position so
exon-1..exon-14 run left-to-right; colored by alternating shade and labeled by
number, with no legend row

```ts
segmentDomainTypes: Annotation[]
```

#### getter: segmentLabels

accession -> number drawn on each segment band: the trailing number of the
feature name ("exon-3" -> "3"), else its 1-based position

```ts
segmentLabels: Map<string, string>
```

#### getter: selectionFasta

the selected block as FASTA: the selected rows on screen, top to bottom, each
with its letters across the file's columns from `start` to `end`, gaps included

```ts
selectionFasta: string
```

#### getter: selectionFileSpan

`selection`'s columns clamped to the file's

```ts
selectionFileSpan: { start: number; end: number; } | undefined
```

#### getter: selectionSize

the columns and rows the selection covers, for the header's readout. Columns
count the file's columns from `start` to `end`, hidden ones included, as
`selectionFasta` copies them.

```ts
selectionSize: { columns: number; rows: number; } | undefined
```

#### getter: sequenceType

Detects sequence type based on letters present in the alignment. Returns 'dna',
'rna', or 'amino'. Hidden columns count, so trimming to a few columns keeps the
type.

```ts
sequenceType: "amino" | "dna" | "rna"
```

#### getter: settingsDocked

whether the open settings panel sits beside the alignment, taking
`settingsPanelWidth` out of the width the view lays out in. In a narrower view
it covers the alignment's right side

```ts
settingsDocked: boolean
```

#### getter: sharedTrackIdWarnings

a note on each `columnTracks` record whose `id` another track of the view has:
an earlier record, or a track the viewer or the alignment file makes

```ts
sharedTrackIdWarnings: string[]
```

#### getter: showHorizontalScrollbar

```ts
showHorizontalScrollbar: boolean
```

#### getter: showMsaLetters

```ts
showMsaLetters: boolean
```

#### getter: shownTrackNames

the names of the tracks `tracks` shows

```ts
shownTrackNames: string[]
```

#### getter: shownTracks

the tracks `allTracks` offers that `tracks` or their default shows

```ts
shownTracks: BasicTrack[]
```

#### getter: showTreeText

```ts
showTreeText: boolean
```

#### getter: showVerticalScrollbar

```ts
showVerticalScrollbar: boolean
```

#### getter: tipLabelIndex

the tip labels sorted once, so a label cut to fit keeps what tells it from the
rest

```ts
tipLabelIndex: LabelIndex
```

#### getter: tipNames

the leaf names of the whole tree

```ts
tipNames: Set<string>
```

#### getter: topBandHeight

the band across the top: the minimap over the alignment, the row panel headers,
and the tree overview stacked on the scale bar, as tall as the tallest of the
three

```ts
topBandHeight: number
```

#### getter: totalHeight

```ts
totalHeight: number
```

#### getter: totalTrackAreaHeight

total height of track area (px)

```ts
totalTrackAreaHeight: number
```

#### getter: totalWidth

```ts
totalWidth: number
```

#### getter: trackLabelWidth

the px the widest shown track name takes at labelFitFontSize and the gap before
it, or 0 with the track labels or their names off

```ts
trackLabelWidth: number
```

#### getter: trackSources

the id and name of each track the view offers, shown or hidden, read from what
the track is made from. A secondary structure counts before its arcs are
resolved, and a bracket highlight before its bands, so a zoom leaves the list as
it is

```ts
trackSources: { id: string; name: string; }[]
```

#### getter: tree

the tree as the file or the alignment gives it, rerooted where `rows.tree.root`
asks. Every node id, and so `collapsed`, `rotated` and `showOnly`, refers to
this tree.

```ts
tree: NodeWithIds
```

#### getter: treeAreaWidthMinusMargin

the right edge the tip labels end at, which is the tree area less the margin and
the bracket gutter

```ts
treeAreaWidthMinusMargin: number
```

#### getter: treeDrawn

whether a tree draws beside the labels: false for a file with no tree, and with
the branches hidden

```ts
treeDrawn: boolean
```

#### getter: treeHierarchy

the whole tree as a hierarchy, every clade expanded and none in focus, which the
clade marks resolve against

```ts
treeHierarchy: HierarchyNode<NodeWithIds>
```

#### getter: treeLayout

`root` laid out on new nodes in row and branch-length units, read in pixels
through `rowHeight` and `effectiveTreeWidth`. A zoom leaves it and every node in
it as they are, and an observer reading a node's `x` or `len` observes the size
it scales by.

```ts
treeLayout: { root: LaidOutNode<NodeWithIds>; leaves: LaidOutNode<NodeWithIds>[]; rootToTipLength: number; }
```

#### getter: treeLeadRows

the row names `rows.sort` lists, which a tree rotates its clades towards.
Without a tree `arrangedTree` already puts them first.

```ts
treeLeadRows: string[]
```

#### getter: treeMatchWarnings

notes on a tree and an alignment whose names differ: the tips naming no row,
which draw no sequence, and the rows the tree lacks, which are not drawn

```ts
treeMatchWarnings: string[]
```

#### getter: treeNewick

the tree as Newick in the order and with the root it is drawn, with every clade,
collapsed or out of focus

```ts
treeNewick: string
```

#### getter: treeOrder

the order each node's children draw in, `rows.tree.order` or `branchLength`
where it is unset

```ts
treeOrder: TreeOrder
```

#### getter: treeOverviewClades

the `clades` bands and brackets in the overview's own row space, which the focus
does not narrow. A record with only an `op` draws nothing there

```ts
treeOverviewClades: ResolvedClade[]
```

#### getter: treeOverviewFocusRows

the inclusive tip rows the focused subtree covers in the overview, which is the
box drawn on it. undefined with no focus

```ts
treeOverviewFocusRows: [number, number] | undefined
```

#### getter: treeOverviewHeight

height of the band the tree overview draws in, zero when it is off

```ts
treeOverviewHeight: number
```

#### getter: treeOverviewLayout

the whole tree laid out for the overview, or undefined when the overview is off.
The focus is left out, so the focused subtree draws inside the whole tree, and
the collapsed clades are folded, since those are rows the view no longer has.
`x` is in tip-index space and `len` is a fraction of the root-to-tip length, so
one layout serves any band size.

```ts
treeOverviewLayout: { root: LaidOutNode<NodeWithIds>; numTips: number; maxDepthToLeaf: number; showBranchLen: boolean; } | undefined
```

#### getter: treeRoot

where the tree is rooted, `rows.tree.root`: undefined keeps the file's root

```ts
treeRoot: TreeRoot | undefined
```

#### getter: treeScaleBar

the branch-length scale bar over the tree, the guide of its branch-length scale:
undefined in cladogram mode, with the tree off, or when the tree area is too
narrow for one

```ts
treeScaleBar: { step: number; px: number; label: string; } | undefined
```

#### getter: treeTips

the leaf names of the whole tree and its depth in levels. The fit reads these,
so a collapse or a focus leaves the tree area as it is

```ts
treeTips: { names: string[]; depth: number; }
```

#### getter: trimSpan

the file columns `trimToSelection` keeps, or undefined while it keeps every
column

```ts
trimSpan: { start: number; end: number; } | undefined
```

#### getter: typeFilteredAnnotations

the annotations the filter dialog leaves on

```ts
typeFilteredAnnotations: Annotation[]
```

#### getter: unknownTrackWarnings

a note on each `tracks` key no track of the view has that is neither a built-in
track's id, which the data may or may not make, nor a `columnTracks` id

```ts
unknownTrackWarnings: string[]
```

#### getter: unmatchedAnnotationWarnings

a note on a GFF none of whose features names a row of the alignment

```ts
unmatchedAnnotationWarnings: string[]
```

#### getter: unreadRowFilters

the tests of `rows.filter` that do not read, each with its index and why, which
`filteredTree` leaves out

```ts
unreadRowFilters: { index: number; problem: string; }[]
```

#### getter: unreadSnapshotKeys

a line for each top-level key the loaded snapshot wrote that no property of the
view, its host's composed ones included, reads

```ts
unreadSnapshotKeys: string[]
```

#### getter: unshareableData

loaded documents left out of the snapshot, largest first. A file opened from
disk or pasted in becomes inline text, and DataModel drops an inline document
past the factory's `maxInlineSnapshotBytes`.

The standalone app drops `#data=` from the address bar while the list is
non-empty or the encoded link would pass its `maxLinkLength`, so a copied link
never opens an empty viewer unannounced. A document fetched from a URL never
appears here, since the snapshot keeps its filehandle.

Empty when `hostRestoresData` is true.

```ts
unshareableData: UnshareableData[]
```

#### getter: usableResidueMappings

the mappings that fit the loaded alignment. A row-level problem drops the whole
mapping; a malformed segment drops only that segment.

```ts
usableResidueMappings: ResidueMapping[]
```

#### getter: verticalScrollbarWidth

```ts
verticalScrollbarWidth: 0 | 20
```

#### getter: viewport

the columns on screen. Public API: MSAViewer's onViewportChange reports it.

```ts
viewport: Viewport | undefined
```

#### getter: visibleDomainTypes

the domain types currently drawn on the alignment (filtered-on), shared by the
on-screen legend and the SVG export legend: the categorical types ordered by
sequence position. Ordinal segments (exons) are numbered on the band instead

```ts
visibleDomainTypes: Annotation[]
```

#### getter: warnings

the load warnings and the undismissed data warnings, for the header

```ts
warnings: string[]
```

#### getter: wheelZoomAxis

axis a wheel zoom scales, for ctrl+wheel as much as for scroll-zoom:
`scrollZoom`'s, and `both` while it is off

```ts
wheelZoomAxis: "both" | "horizontal" | "vertical"
```

#### getter: wheelZooming

```ts
wheelZooming: boolean
```

#### getter: width

```ts
width: number
```

### MsaView - Methods

#### method: annotationHidden

whether a feature carries a value the reader hid

```ts
annotationHidden: (annotation: Annotation) => boolean
```

#### method: cellAt

the cell at a visible column and row index, in the coordinates a host writes
highlights in. On a gap `residue` is undefined and `letter` is the gap character

```ts
cellAt: (visibleCol: number, rowIndex?: number | undefined) => Cell
```

#### method: columnStatsAt

per-column summary statistics: consensus residue and its identity fraction, both
conservation scores, gap fraction, and the sorted non-gap residue distribution.
undefined past the end of the alignment or for an all-gap column.

```ts
columnStatsAt: (col: number) => ColumnStats | undefined
```

#### method: columnTrackModel

the track a column track spec draws as, computed once per spec. A text track's
height falls through to rowHeight, and its own computed confines the vertical
zoom to it, so a sibling keeps its object and its canvas skips the redraw

```ts
columnTrackModel: (track: ColumnTrackSpec) => BasicTrack
```

#### method: domainLegendItemsPassing

the rows of `domainLegendItems` for the accessions a feature passing one of
`filters` carries: every one where a filter is undefined

```ts
domainLegendItemsPassing: (filters: (FieldPredicate[] | undefined)[]) => LegendItem[]
```

#### method: drawsNamedRow

whether a leaf of the drawn tree draws the alignment row of its name. A
collapsed clade draws the row its label names, an ancestral sequence, unless a
tip has that name: the label is then a support value, and the row is the tip's

```ts
drawsNamedRow: (leaf: HierarchyNode<NodeWithIds>) => boolean
```

#### method: featureOff

```ts
featureOff: (accession: string) => boolean
```

#### method: fieldBranchColors

the branch colors a field gives, each node taking the value its tips agree on

```ts
fieldBranchColors: (encoding: ResolvedPartColor, order: NodeWithIds[]) => Map<string, string>
```

#### method: fillHighlightLabel

a highlight label with `{residue}` and `{position}` filled in from the row's
letter at `start`, which is how the `175` shorthand draws "R175"

```ts
fillHighlightLabel: (label: string, row?: string | undefined, start?: number | undefined) => string
```

#### method: getRowData

```ts
getRowData: (name: string) => { data: { name?: string | undefined; accession?: string | undefined; dbxref?: string | undefined; } | undefined; rowData: Record<string, string> | undefined; }
```

#### method: globalColToVisibleCol

Convert a global column index to a visible column index. Returns undefined if
the column is hidden (in blanks). This is the inverse of visibleColToGlobalCol.

```ts
globalColToVisibleCol: (globalCol: number) => number | undefined
```

#### method: labelOf

the text a row's tip label draws: its `labelField` value, else the row name

```ts
labelOf: (name: string) => string
```

#### method: measureText

the width of `text` at `fontSize` in `fontFace`

```ts
measureText: (text: string, fontSize: number) => number
```

#### method: partColorScale

a part's color with its scale resolved against the values its field takes in
`table`, less the values a legend click hid, or undefined where it names no
field

```ts
partColorScale: (color: PartColor | undefined, table: ScaleTable) => ResolvedPartColor | undefined
```

#### method: residueAtPosition

the 1-based residue of a row at a position in its coordinates, which is the
position itself for a row without them

```ts
residueAtPosition: (rowName: string, position: number) => number
```

#### method: rowDataOf

one row's fields, the single reader of the row table

```ts
rowDataOf: (name: string) => Record<string, string> | undefined
```

#### method: rowPositionLabel

a residue of a row as the tooltips print it: `name:position` in the row's
coordinates, or `row:residue` for a row without them

```ts
rowPositionLabel: (rowName: string, residue: number) => string
```

#### method: rowResidue

The row residue for a structure residue; the inverse of `structureResidue`,
returning undefined in the same cases. `asymId` picks a chain when several
mappings share an entry id, as in a homodimer.

```ts
rowResidue: (structureId: string, position: number, asymId?: string | undefined) => RowResidue | undefined
```

#### method: rowSequence

the row's aligned sequence by the name the tree gives it, including rows a
collapsed clade hides. `MSA.getRow` resolves a FASTA name whose colon a Newick
tool wrote as an underscore, which `rowMap` does not

```ts
rowSequence: (name: string) => string | undefined
```

#### method: scaleOf

the shared scale a record's color object resolves to

```ts
scaleOf: (channel: ColorChannel, table: ScaleTable) => SharedScale
```

#### method: seqEndToGlobalCol

the global column of a span's last residue, clamping a position past the end of
the row to its last residue. Undefined for a row name the alignment does not
have, or a row with no residues.

```ts
seqEndToGlobalCol: (rowName: string, seqPos: number) => number | undefined
```

#### method: seqPosIndex

index of the global column holding each ungapped sequence position of a row. The
domain overlay resolves thousands of these per redraw. Built lazily per row and
cached on the parse.

```ts
seqPosIndex: (rowName: string) => Int32Array<ArrayBufferLike> | undefined
```

#### method: seqPosToGlobalCol

Convert a sequence position (ungapped) to a global column index. Returns
undefined for a row name the alignment does not have.

```ts
seqPosToGlobalCol: (rowName: string, seqPos: number) => number | undefined
```

#### method: seqPosToVisibleCol

Convert a sequence position (ungapped) directly to a visible column index.
Unlike seqPosToGlobalCol, a position the row has no residue at gives undefined,
so a host lights no column for it.

```ts
seqPosToVisibleCol: (rowName: string, seqPos: number) => number | undefined
```

#### method: structureResidue

The structure residue for a row residue. Returns undefined when no segment
covers `seqPos`, or when the row maps onto several structures and `structureId`
does not pick one (see `mappedStructures`).

Positions are 1-based, like `residueMappings` and `highlights`; the column
helpers above are 0-based.

```ts
structureResidue: (rowName: string, seqPos: number, structureId?: string | undefined) => StructureResidue | undefined
```

#### method: textSize

the size a role takes under `text`, or `legacy` where no size is set

```ts
textSize: (role: "base" | "large" | "small", legacy: number) => number
```

#### method: trackHeight

the height a track draws at: what the user dragged its divider to, then the
height its snapshot asked for, then its kind's default. Only a text track falls
through to rowHeight

```ts
trackHeight: (kind: TrackKind, id: string, given?: number | undefined) => number
```

#### method: treeOverviewHit

the subtree a point `y` pixels down the tree overview picks: the deepest one
whose tip range covers every row under that pixel, with the rows it covers. A
pixel stands for several tips on a large tree, which is what keeps the pick off
the individual tips. undefined when the overview is off or the point picks the
whole tree.

```ts
treeOverviewHit: (y: number) => { id: string; rows: [number, number]; } | undefined
```

#### method: visibleColToGlobalCol

Convert a visible column index (what a mouse handler reports) to a column of the
full alignment. A host indexing its own per-column data needs this when columns
are hidden.

```ts
visibleColToGlobalCol: (visibleCol: number) => number
```

#### method: visibleColToRowLetter

Return the character a row holds at a visible column: a residue, or the gap
character (`-` or `.`) on a gap. Undefined for a row name the alignment does not
have or a column past the row's end.

```ts
visibleColToRowLetter: (rowName: string, visibleCol: number) => string | undefined
```

#### method: visibleColToSeqPos

Convert a visible column to a row-specific sequence position (0-based). Returns
undefined if the position is a gap in the sequence.

Public API, like the sibling converters (visibleColToGlobalCol,
seqPosToVisibleCol, globalColToVisibleCol, seqPosToGlobalCol) hosts use to
translate between columns and residue positions. Keep them stable.

```ts
visibleColToSeqPos: (rowName: string, visibleCol: number) => number | undefined
```

#### method: visibleColToSeqPosOneBased

Convert a visible column to a row-specific sequence position (1-based). Returns
undefined if the position is a gap in the sequence.

```ts
visibleColToSeqPosOneBased: (rowName: string, visibleCol: number) => number | undefined
```

#### method: visibleSpan

the visible columns a span covers, in highlight coordinates: `start` and `end`
are 1-based residues of `row`, or columns of the file without it. A fractional
position, as a zoom gesture reports one, widens to the whole residue or column
it falls in. A span entirely on hidden columns, or naming a row the alignment
lacks, gives undefined.

```ts
visibleSpan: ({ row, start: rawStart, end: rawEnd }: Region) => { startCol: number; endCol: number; } | undefined
```

### MsaView - Actions

#### action: addWarning

record a non-fatal load problem: a layer that failed to load, a file that failed
to parse. A message already on the list is not added again

```ts
addWarning: (warning: string) => void
```

#### action: applyGFFText

parse GFF3, or an InterProScan JSON response, into the annotations

```ts
applyGFFText: (gffText: string) => void
```

#### action: applyHighlight

show `highlights` for `owner`, replacing that owner's previous ones and leaving
other owners' in place

```ts
applyHighlight: (owner: string, highlights: Highlight[]) => void
```

#### action: calculateNeighborJoiningTreeFromMSA

Calculate a neighbor joining tree from the current MSA, on BLOSUM62 distances
for a protein alignment and Jukes-Cantor distances for a DNA or RNA one. Throws
above `maxNeighborJoiningRows`: the join loop is cubic and runs on the main
thread, and 800 rows freeze the tab for ten seconds with no cancel.

```ts
calculateNeighborJoiningTreeFromMSA: () => void
```

#### action: clearHighlight

remove `owner`'s highlights, leaving other owners' in place

```ts
clearHighlight: (owner: string) => void
```

#### action: clearNodeState

forget `collapsed`, `rotated` and `showOnly`, whose path-derived node ids name
other nodes once the tree changes shape, and let the clade marks seed them again

```ts
clearNodeState: () => void
```

#### action: clearRotated

```ts
clearRotated: () => void
```

#### action: clearSelection

clear the selection, and the trim to it

```ts
clearSelection: () => void
```

#### action: clearWarnings

```ts
clearWarnings: () => void
```

#### action: countFontLoad

```ts
countFontLoad: () => void
```

#### action: doScrollX

```ts
doScrollX: (deltaX: number) => void
```

#### action: doScrollY

```ts
doScrollY: (deltaY: number) => void
```

#### action: drawRelativeTo

draw the alignment with positions numbered relative to the given row's sequence
(its node id), instead of in raw MSA-column coordinates

```ts
drawRelativeTo: (id: string | undefined) => void
```

#### action: endWheelZoom

```ts
endWheelZoom: () => void
```

#### action: exportNewick

save `treeNewick` as a file

```ts
exportNewick: () => void
```

#### action: exportSVG

```ts
exportSVG: (opts: ExportSvgOptions) => Promise<void>
```

#### action: fit

```ts
fit: () => void
```

#### action: fitHorizontally

```ts
fitHorizontally: (maxColWidth?: number) => void
```

#### action: fitVertically

```ts
fitVertically: (maxRowHeight?: number) => void
```

#### action: replaceTree

swap in a different tree over the same alignment, clearing the node state
(`clearNodeState`) and the tree's filehandle

```ts
replaceTree: (newick: string) => void
```

#### action: rerootAt

root the tree on the branch above the given node. The node's tips are a split of
the unrooted tree, and the side of it that is a clade in the tree as written
stands for it as an outgroup, by its first and last tip, so the root survives
the path ids changing under it

```ts
rerootAt: (nodeId: string) => void
```

#### action: reset

Return to the import form: reset every property not in `preservedOnReset` to its
default, keeping `rows.tree.order`, `nodes.show`, `nodes.labels`, `labels.show`,
`labels.align`, `branches.show` and `branches.lengths`, and the sub-row layout
as the one piled mark over every feature where a mark piles, then clear the
file-derived volatiles applySnapshot does not touch.

```ts
reset: () => void
```

#### action: resetZoom

restore the default column width and row height

```ts
resetZoom: () => void
```

#### action: revealRegion

zoomToRegion, and for a region naming a row, also scroll that row to the middle
of the alignment, as Go to does. What `region` opens on; a caller following a
range as it moves wants zoomToRegion alone, which leaves the reader's vertical
scroll where they put it.

```ts
revealRegion: (region: Region) => void
```

#### action: seedCladeOps

apply each clade's `op` (`collapse`, `focus` or `rotate`) to the node state. An
op that resolves to no node, as against the flat stub before a tree loads,
leaves the ops to seed again

```ts
seedCladeOps: () => void
```

#### action: selectBlock

select the block between two cells given as visible column and row indices, the
coordinates a drag reports, clamped to the alignment. A cell with no `row`
selects the columns across every row, and so does a block spanning every row on
screen.

```ts
selectBlock: (anchor: { col: number; row?: number | undefined; }, head: { col: number; row?: number | undefined; }) => void
```

#### action: setAllowedGappyness

```ts
setAllowedGappyness: (arg: number) => void
```

#### action: setAnnotations

Set the overlay annotations (an empty list clears them). InterProScan, GFF, user
uploads and NCBI CDD all arrive here as Annotation[].

Leaves `showDomains` alone, because a restored snapshot reloads its GFF and must
keep a hidden overlay hidden.

```ts
setAnnotations: (annotations: Annotation[]) => void
```

#### action: setAvailableHeight

```ts
setAvailableHeight: (height?: number | undefined) => void
```

#### action: setBranches

replace the tree edges' `show`, `lengths` and `encoding`

```ts
setBranches: (branches?: Branches | undefined) => void
```

#### action: setBranchesShown

draw or hide the tree's edges, `branches.show`

```ts
setBranchesShown: (show: boolean) => void
```

#### action: setBranchLengths

lay the edges out by their branch lengths, or draw a cladogram,
`branches.lengths`

```ts
setBranchLengths: (lengths: boolean) => void
```

#### action: setCellsFilledBy

hand the cells to the residues, to the feature marks, or to neither, which moves
the cells' color object to the letters: `marks` leaves `residues.encoding` out,
and `residues` writes `encoding.fill`

```ts
setCellsFilledBy: (by: CellsFilledBy) => void
```

#### action: setClades

replace the clades the viewer marks (see docs/layers.md)

```ts
setClades: (clades: Clade[]) => void
```

#### action: setColumnTracks

```ts
setColumnTracks: (tracks: ColumnTrackSpec[]) => void
```

#### action: setColWidth

set col width (px)

```ts
setColWidth: (n: number) => void
```

#### action: setConsensusInGaps

```ts
setConsensusInGaps: (arg: boolean) => void
```

#### action: setCurrentAlignment

switch to another alignment of a multi-alignment file (Stockholm). Clears the
collapsed and rotated node ids, the subtree in focus, the reference row, the
selection and the trim to it, the hovered and the clicked cell and the scroll
position, which all refer to the previous alignment

```ts
setCurrentAlignment: (n: number) => void
```

#### action: setData

set the alignment/tree/metadata/domain data directly from strings, bypassing the
filehandle loaders

```ts
setData: (data: { msa?: string | undefined; tree?: string | undefined; treeMetadata?: string | undefined; gff?: string | undefined; }) => void
```

#### action: setEmbeddedMode

```ts
setEmbeddedMode: (arg: boolean) => void
```

#### action: setEncoding

replace what every feature mark, features panel and features track reads where
it names none

```ts
setEncoding: (encoding?: FeatureEncodingSpec | undefined) => void
```

#### action: setError

set error state

```ts
setError: (error?: unknown) => void
```

#### action: setFacet

band the rows by a `rowData` field, `{field, sort?}` or the field name alone, or
unset the bands

```ts
setFacet: (facet?: FacetSpec | undefined) => void
```

#### action: setFeatures

```ts
setFeatures: (features: Feature[]) => void
```

#### action: setFilter

show or hide an annotation type. Only a choice that differs from the type's
default is recorded; see `turnedOffFeatures`

```ts
setFilter: (accession: string, shown: boolean) => void
```

#### action: setFilters

`setFilter` over many accessions as one change, so the overlay draws once

```ts
setFilters: (accessions: readonly string[], shown: boolean) => void
```

#### action: setGapsAsLines

```ts
setGapsAsLines: (arg: boolean) => void
```

#### action: setGFF

store the GFF text in the snapshot like the alignment and tree. The parsed
annotations are volatile and a blob filehandle is cleared once read, so the text
is the only persisted copy. An autorun parses it into annotations, and clears
the ones it drew when the text goes. New text drops the filehandle, as setMSA
does

```ts
setGFF: (result?: string | undefined) => void
```

#### action: setGFFFilehandle

```ts
setGFFFilehandle: (gffFilehandle?: FileLocation | undefined) => void
```

#### action: setHeaderHeight

```ts
setHeaderHeight: (arg: number) => void
```

#### action: setHeight

set the height of the view in px

```ts
setHeight: (height: number) => void
```

#### action: setHeldTrimSpan

keep the trimmed columns where they are while a drag reselects inside them, so
the cells under the pointer stay put; undefined lets the trim follow the
selection again

```ts
setHeldTrimSpan: (span?: { start: number; end: number; } | undefined) => void
```

#### action: setHiddenCategories

replace the `{field, value}` pairs the legend hides

```ts
setHiddenCategories: (hidden: HiddenCategory[]) => void
```

#### action: setHideGaps

hide columns that are entirely (or mostly, see allowedGappyness) gaps

```ts
setHideGaps: (arg: boolean) => void
```

#### action: setHideHeader

```ts
setHideHeader: (arg: boolean) => void
```

#### action: setHighlightedColumns

set highlighted columns

Public API: jbrowse-plugin-msaview calls this from its afterCreateAutoruns.

```ts
setHighlightedColumns: (columns?: number[] | undefined) => void
```

#### action: setHighlights

```ts
setHighlights: (highlights: Highlight[]) => void
```

#### action: setHighResScaleFactor

update the canvas scale factor when the device pixel ratio changes (moving
between monitors, browser zoom)

```ts
setHighResScaleFactor: (arg: number) => void
```

#### action: setHostCarriesData

declare that this host restores the loaded documents itself, which keeps
`unshareableData` empty. See `hostCarriesData`

```ts
setHostCarriesData: (arg: boolean) => void
```

#### action: setHoveredHighlight

```ts
setHoveredHighlight: (key?: string | undefined) => void
```

#### action: setHoveredTreeNode

set hovered tree node and its descendants

```ts
setHoveredTreeNode: (nodeId?: string | undefined) => void
```

#### action: setImportForm

```ts
setImportForm: (arg: boolean) => void
```

#### action: setKeepReferenceColumns

```ts
setKeepReferenceColumns: (arg: boolean) => void
```

#### action: setLabels

replace the tip labels' `show`, `align` and `encoding`

```ts
setLabels: (labels?: Labels | undefined) => void
```

#### action: setLabelsAlign

align the tip labels to `left` or `right`, `labels.align`

```ts
setLabelsAlign: (align: LabelAlign) => void
```

#### action: setLabelsShown

draw or hide the tip labels, `labels.show`

```ts
setLabelsShown: (show: boolean) => void
```

#### action: setLegendShown

expand or collapse the key that floats over the alignment, `legend.show`

```ts
setLegendShown: (show: boolean) => void
```

#### action: setLettersShown

draw or leave out the residue letters, `residues.letters.show`

```ts
setLettersShown: (show: boolean) => void
```

#### action: setLoadingMSA

```ts
setLoadingMSA: (arg: boolean) => void
```

#### action: setLoadingTree

```ts
setLoadingTree: (arg: boolean) => void
```

#### action: setMarks

replace the feature marks the alignment panel draws, or unset them, which draws
one mark over every feature

```ts
setMarks: (marks?: AlignmentFeaturesSpec[] | undefined) => void
```

#### action: setMouseClickPos

pin the cell at a visible column and row index. It stays on that residue as
columns are hidden and rows are sorted or collapsed

```ts
setMouseClickPos: (col?: number | undefined, row?: number | undefined) => void
```

#### action: setMousePos

set mouse position (row, column) in the MSA

Public API: a host calls this (and reads `mouseCol`) to sync hover with its own
view, such as a genome view or 3D structure. Keep the name and signature stable.

```ts
setMousePos: (col?: number | undefined, row?: number | undefined) => void
```

#### action: setMSA

replace the alignment text and drop its filehandle, so the snapshot carries the
new text

```ts
setMSA: (result: string) => void
```

#### action: setMSAFilehandle

```ts
setMSAFilehandle: (msaFilehandle?: FileLocation | undefined) => void
```

#### action: setNodeLabelsShown

draw or hide the label the Newick file gives each internal node,
`nodes.labels.show`

```ts
setNodeLabelsShown: (show: boolean) => void
```

#### action: setNodes

replace the internal nodes' `show`, `labels` and `encoding`

```ts
setNodes: (nodes?: Nodes | undefined) => void
```

#### action: setNodesShown

draw or hide the bubble on each internal node, `nodes.show`

```ts
setNodesShown: (show: boolean) => void
```

#### action: setRegion

```ts
setRegion: (region?: Region | undefined) => void
```

#### action: setResidueMappings

replace the alignment<->structure correspondence (see docs/layers.md)

```ts
setResidueMappings: (mappings: ResidueMapping[]) => void
```

#### action: setResidueScale

set the scale of the channel the cells take, or of the letters' where
`residues.encoding` writes `color` alone. Each channel keeps its `field`, so
under a `fill` reading `feature` the feature marks keep the cells while one
draws a feature, and the scale shows in the logo, the reference row and the
structure paint. A scheme picked in the color menu also calls
`setCellsFilledBy('residues')` while the marks hold the cells

```ts
setResidueScale: (scale: ResidueScale) => void
```

#### action: setRowCoordinates

replace the coordinate systems the rows are numbered in (see docs/layers.md)

```ts
setRowCoordinates: (records: RowCoordinates[]) => void
```

#### action: setRowData

replace the row table, which the model keeps as the JSON string
`data.treeMetadata` (see docs/layers.md)

```ts
setRowData: (rowData: RowDataInput) => void
```

#### action: setRowHeight

set row height (px)

```ts
setRowHeight: (n: number) => void
```

#### action: setRowPanels

replace the panels drawn between the tree and the alignment

```ts
setRowPanels: (panels: RowPanelSpec[]) => void
```

#### action: setRows

replace the row axis's filter, sort and tree, clearing the node state
(`clearNodeState`) where the root changes

```ts
setRows: (rows?: Rows | undefined) => void
```

#### action: setRowSort

set `rows.sort`, the row names that lead and the `{field, order}` keys, keeping
`rows.filter`, `rows.color` and `rows.tree`; undefined leaves the sort out

```ts
setRowSort: (sort?: RowSort[] | undefined) => void
```

#### action: setScrollX

```ts
setScrollX: (n: number) => void
```

#### action: setScrollY

set scroll Y-offset (px), clamped to keep the alignment in view

```ts
setScrollY: (n: number) => void
```

#### action: setScrollZoom

scroll on a plain wheel, `false`, or zoom the axis named

```ts
setScrollZoom: (arg: ScrollZoom) => void
```

#### action: setSelection

select a block, in `selection` coordinates. `start` and `end` may come in either
order.

```ts
setSelection: (selection?: MsaSelection | undefined) => void
```

#### action: setSettingsOpen

```ts
setSettingsOpen: (arg: boolean) => void
```

#### action: setShowDomains

toggle the annotation overlay on the alignment

```ts
setShowDomains: (arg: boolean) => void
```

#### action: setShowOnly

show only the subtree rooted at the given node id (pass undefined to show the
whole tree again)

```ts
setShowOnly: (node?: string | undefined) => void
```

#### action: setStatus

```ts
setStatus: (status?: { msg: string; onCancel?: (() => void) | undefined; } | undefined) => void
```

#### action: setText

the family and base size the labels, headings and ticks take; undefined gives
each its own size back

```ts
setText: (text?: TextStyle | undefined) => void
```

#### action: setTrackHeight

set the height of the track `id`; see `tracks`

```ts
setTrackHeight: (id: string, height: number) => void
```

#### action: setTrackLabelsShown

```ts
setTrackLabelsShown: (arg: boolean) => void
```

#### action: setTracksShown

show or hide several tracks at once, as the track selector's Show all and Hide
all do. A choice matching the track's default is dropped, so it stays out of the
shared URL

```ts
setTracksShown: (ids: string[], shown: boolean) => void
```

#### action: setTree

replace the tree text and drop its filehandle, as setMSA does

```ts
setTree: (result: string) => void
```

#### action: setTreeFilehandle

```ts
setTreeFilehandle: (treeFilehandle?: FileLocation | undefined) => void
```

#### action: setTreeMetadata

replace the row table's JSON text and drop its filehandle, as setMSA does

```ts
setTreeMetadata: (result: string) => void
```

#### action: setTreeMetadataFilehandle

```ts
setTreeMetadataFilehandle: (treeMetadataFilehandle?: FileLocation | undefined) => void
```

#### action: setTreeOrder

set the order each node's children draw in, `rows.tree.order`

```ts
setTreeOrder: (order: TreeOrder) => void
```

#### action: setTreeRoot

reroot the tree as `rows.tree.root` spells it, which clears the node state
(`clearNodeState`)

```ts
setTreeRoot: (root?: TreeRoot | undefined) => void
```

#### action: setTrimToSelection

```ts
setTrimToSelection: (arg: boolean) => void
```

#### action: setWidth

```ts
setWidth: (arg: number) => void
```

#### action: showHiddenRows

bring back every row hidden through its tip, leaving the collapsed clades
collapsed

```ts
showHiddenRows: () => void
```

#### action: toggleCollapsed

collapse or un-collapse the subtree rooted at the given tree node id. A tip's id
hides its row, which `showHiddenRows` brings back

```ts
toggleCollapsed: (node: string) => void
```

#### action: toggleLegendItem

a click on a legend row: hides the value it keys, or shows it again. A row of
the accession key turns its feature type off or on in the filter dialog's
`turnedOffFeatures`

```ts
toggleLegendItem: (hides: LegendHides, value: string) => void
```

#### action: toggleRotated

reverse the order of the given node's children, or restore it

```ts
toggleRotated: (node: string) => void
```

#### action: toggleTrack

```ts
toggleTrack: (id: string) => void
```

#### action: treeOverviewClick

focus the subtree a click `y` pixels down the tree overview lands on. A click
inside the box already drawn there clears the focus, the way clicking the
focused branch again does.

```ts
treeOverviewClick: (y: number) => void
```

#### action: wheelZoomToPos

zoomToPos for one wheel or pinch frame. The alignment keeps the blocks it drew
at the start of the gesture, scaled, and redraws them only once they stop
covering the viewport; endWheelZoom redraws them sharp

```ts
wheelZoomToPos: (scaleFactor: number, offsetX: number, offsetY: number) => void
```

#### action: zoomAtCenter

zoom by `scaleFactor` about the center of the alignment area

```ts
zoomAtCenter: (scaleFactor: number, axis?: "both" | "horizontal" | "vertical") => void
```

#### action: zoomIn

```ts
zoomIn: () => void
```

#### action: zoomOut

```ts
zoomOut: () => void
```

#### action: zoomToPos

Smoothly zoom by a continuous scaleFactor. The column under the cursor
(offsetX/offsetY, px relative to the MSA area) stays anchored horizontally.
Vertically the anchor is biased toward y=0 when the alignment nearly fits the
viewport, fading to cursor-anchoring as the alignment grows taller than the
viewport. Drives wheel/trackpad-pinch zoom. `axis` holds one cell dimension
fixed; the held axis still re-anchors its scroll offset, since the other one can
change how much of the alignment fits.

```ts
zoomToPos: (scaleFactor: number, offsetX: number, offsetY: number, axis?: "both" | "horizontal" | "vertical") => void
```

#### action: zoomToRegion

zoom and scroll so a span fills the alignment's width, in highlight coordinates
(see visibleSpan). Does nothing before the viewer knows its width, or for a span
that resolves to no visible column.

```ts
zoomToRegion: (region: Region) => void
```

#### action: zoomToSelection

zoom and scroll so the selected columns fill the alignment's width, and, where
the selection names its rows, so those rows fill its height

```ts
zoomToSelection: () => void
```
