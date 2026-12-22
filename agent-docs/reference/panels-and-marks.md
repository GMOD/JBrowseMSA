# Panels and marks

react-msaview has two scales. The row scale is the set of tips, ordered by the
tree. The column scale is the alignment. Every component is a panel bound to one
of them: the tree, the alignment and the planned strips share rows, and the
tracks and the ruler share columns. The alignment is the one panel on both
scales. Naming this lets the viewer draw the figures ggtree, gggenes and a
surveillance paper's tip-aligned matrix draw today, from data an agent pushes
into the snapshot, in the vocabulary jbrowse-components uses for
`LinearMarkDisplay`.

Two target figures, in order of work:

- **H5 surveillance figure.** A phylogram with support values on internal nodes,
  tip labels colored by lineage, translucent rectangles behind named clades with
  labeled brackets, an inset overview of the full tree with the focused clade
  boxed, and a tip-aligned categorical matrix of eight segment lineages with a
  legend.
- **Gene neighborhoods.** A tree beside one row of strand arrows per genome,
  each arrow labeled and filled by gene name, with a legend and no alignment.

## Vocabulary

- **Panel.** A component that owns one scale and shares the other. Adding one
  changes layout, the width bookkeeping in `msaAreaWidth`, and the clip groups
  in `renderToSvg.tsx`. ggtree uses the word the same way: `facet_plot(panel=)`
  and `geom_facet` add a named panel sharing the tree's y, and `msaplot` and
  `gheatmap` are two such panels.
- **Mark.** What a panel draws: a span, a bar, a glyph, a label, a tint. Adding
  one is a draw function.
- **Channel.** A visual property of a mark that a field feeds: `color`, `label`,
  `glyph`, `x`, `x2`.
- **Scale.** How a channel reads a field: the color object's
  `scale: {type, domain, range, scheme}` and `legend: {title}`, `scales.ts`,
  spelt as Vega-Lite and jbrowse-components' ADR-238 and ADR-240 spell them. An
  ordinal scale takes a palette name as its `scheme` or a color list as its
  `range` and produces a legend; the continuous kinds are in
  [scales-and-guides](scales-and-guides.md).
- **Transform.** A change of coordinates before drawing. The viewer has one
  today, the projection of residue positions through gaps, and gains one more,
  `align`.
- **Position.** How marks that would land on top of each other share the room
  instead. ggplot2 spells its adjustments `position_identity`, `position_stack`
  and so on, and gggenomes adds `position_pile` and `position_strandpile`; a
  `features` panel's `position` takes gggenomes' `pile` and `strandpile`, and an
  alignment mark's `position` takes `overlap`, ggplot2's identity, and `pile`,
  every piled mark of a row sharing one set of lanes. `identity` stays a scale
  type alone. A position moves a mark, it never redraws one, which is why
  `strandpile` is lane arithmetic and touches no renderer.

"Layer" stays out of the public vocabulary. In ggplot a layer is data plus geom
plus stat in one coordinate space, and ggtree adds panels with `facet_plot`. In
a linked multi-panel viewer the word covers both a panel and a mark, and the two
cost different things to add. `docs/layers.md` keeps its filename, and the R `+`
composition in `layers.R` stays, since ggtree users expect it.

## The general layout

ComplexHeatmap states the layout this viewer has: a body, and on each side of it
a list of marginal annotations, each one a mark over the axis it shares with the
body. The alignment is the body. `columnTracks` are the annotations above it and
`rowPanels` the annotations left of it, and the tree is the first row panel, the
way a dendrogram is a row annotation there. Vega-Lite spells the same layout as
a concat of views with a shared positional scale.

Everything else is a guide, in Vega's sense: `TreeRuler` is the axis of the
branch-length scale, the position ruler is the axis of the column scale, a
legend is the guide of a color scale, and the minimap and the tree overview are
brushes on the two positional scales. A guide has no data of its own, so it
takes no record in either list.

What the layout gives the API:

- **One mark vocabulary on both axes.** A `bar` of one value per column is a
  `columnTracks` record today. A `bar` of one value per row, such as genome
  size, is a `rowPanels` record reading a `rowData` field. `text` and `rect`
  work the same way, `features` and `link` index positions along the axis, and
  the record fields match across the two lists: `mark`, `id`, `name`, `encoding`
  keyed by channel, and `height` or `width` for the extent across the shared
  axis.
- **`side` for the other two sides.** `side: "right"` on a row panel puts it
  past the alignment, where `gheatmap` places its matrix beside the tip labels,
  and `side: "bottom"` on a track puts a ruler or a logo under the alignment.
  Both default to the side they draw on today, so the field costs nothing until
  a figure needs it.
- **Two lists stay two lists.** `columnTracks` is shipped and travels in shared
  URLs, and the track machinery (`tracks`, `heightKey`, `hideGaps`) is
  column-only. A single `panels` list with an `axis` field would deprecate a
  property to gain a name.
- **The body has a list too.** `marks` holds the feature marks the alignment
  draws over its cells, with the record fields the other two lists use: `mark`,
  `encoding` keyed by channel, `height`, plus a `filter` over the feature table.
  See the decision below.

## What the figures need

| Mark                             | ggtree / gggenes                 | react-msaview today                                               |
| -------------------------------- | -------------------------------- | ----------------------------------------------------------------- |
| Phylogram, scale bar             | `ggtree`                         | `renderTree`, `TreeRuler`                                         |
| Collapsed clade + tip count      | `collapse`                       | `renderCollapsedTriangles`, seeded by `clades` `op: "collapse"`   |
| Tip labels                       | `geom_tiplab`                    | `renderTreeLabels` (`renderTreeCanvas.ts:287`)                    |
| Tip labels colored by a field    | `aes(color=)`                    | missing; `treeMetadata` holds the data and no channel reads it    |
| Support values on internal nodes | `geom_nodelab`                   | missing; parsed and never drawn                                   |
| Clade highlight rectangle        | `geom_hilight`                   | `clades` with `mark: "band"` (`renderTreeCanvas.ts`)              |
| Clade bracket + label            | `geom_cladelab`                  | `clades` with `mark: "bracket"` (`cladeBrackets.ts`)              |
| Bracket over a run of tips       | `geom_strip`                     | a `bracket` record over `range`                                   |
| Branches colored by a group      | `groupClade`, `aes(color=group)` | missing                                                           |
| Tree overview inset              | `viewClade`, `geom_zoom_clade`   | `showTreeOverview` (`renderTreeOverview.ts`)                      |
| Tip-aligned categorical matrix   | `gheatmap`                       | missing                                                           |
| Legend for a categorical scale   | `scale_*_manual`                 | `AnnotationLegend`, keyed to domain accessions only               |
| Strand arrow spans per row       | `geom_gene_arrow`                | `drawFeatureSpans.ts`, over columns or over residue positions     |
| Arrow filled by a field, labeled | `aes(fill=)`                     | top-level `encoding.color` and `encoding.text`, or a record's own |
| Rows aligned on one gene         | `make_alignment_dummies`         | the `align` transform on a `features` panel                       |

## Decisions

### Row panels are an array of records, mirroring `columnTracks`

```json
"rowPanels": [
  {
    "mark": "rect",
    "encoding": { "color": { "field": "HA", "scale": { "scheme": "hue" } } },
    "width": 12
  },
  {
    "mark": "rect",
    "encoding": { "color": { "field": "NA" } },
    "name": "NA segment"
  },
  {
    "mark": "features",
    "coordinates": "sequence",
    "encoding": {
      "color": { "field": "Name", "scale": { "scheme": "hue" } },
      "text": { "field": "Name" }
    },
    "transform": [{ "type": "align", "on": "genE" }]
  }
]
```

`columnTracks` is already an array of `{mark}` records on the column scale, and
`rowPanels` is its counterpart on the row scale. Eight `rect` records reproduce
a `gheatmap`, and one `features` record reproduces the gene figure. Each record
carries its own `encoding`, the way each mark in `LinearMarkDisplay` does, so a
panel's channels sit beside the panel they color. A channel is named for the
part of the mark it paints: `color` for a strip's cell, a span's body or a bar,
`text` for a span's label, and `y` for a bar's height. Each channel nests its
`scale` and `legend` the way jbrowse-components' displays do, so a bar's top is
`y.scale.domainMax` and a color channel's palette is `scale.scheme`.
jbrowse-components paints every single-paint mark with `color`, and so does this
viewer since 12.0; only the residue mark, a cell carrying a letter, keeps
`residues.encoding.fill` and `residues.encoding.color` for its two paints. A
strip's `width` is in pixels and defaults to the row height, and `name` defaults
to the field, covering `gheatmap`'s `width` and `custom_column_labels`. A strip
over a field every row shares one scale, so eight strips of segment lineages
share one legend when they declare the same scale and `legend.title`.

The marks the viewer always draws are parts, each a noun with its own `show`
where it has one and its channels under `encoding`, the host's form
(`indels: { show, encoding: { opacity } }`):

```json
"labels": {
  "encoding": {
    "color": { "field": "lineage", "scale": { "scheme": "hue" } },
    "text": { "field": "strain" }
  }
},
"rows": {
  "color": { "field": "clade", "scale": { "domain": ["19B"], "range": ["#e41a1c"] } }
},
"branches": { "encoding": { "color": { "field": "clade" } } },
"nodes": { "show": true, "labels": { "show": false } },
"encoding": { "color": { "field": "Name" } }
```

`labels.encoding.color`, `rows.color` and `branches.encoding.color` read
`rowData`. `branches.encoding.color` colors an edge by a field value when every
tip below it shares the value, and leaves the edge in the default color
otherwise, which is `groupClade` followed by `aes(color = group)` in ggtree,
with the group read from the table. The top-level `encoding.color` reads the
feature table and replaces the accession palette for the domain overlay in the
alignment panel, so a producer can color pathogenic features red; every feature
mark, features panel and features track reads it where it names no color of its
own.

A part is a keyed object, so a snapshot writes each channel in one place. A
channel list let two entries name one channel, and every reader took the first.
ADR-238 in jbrowse-components rejects a part-qualified channel name such as
`rowLabelColor`, so the label's color is `labels.encoding.color`. Node labels
sit under `nodes` as `nodes.labels.show`, a sub-part with its own `show`: the
host spells a feature's labels as parts (`labels: { name, description }`), and a
tree with support values printed and the bubbles hidden is a common figure, so
`nodes.show` turns off the bubbles alone.

`rowPanels` and `columnTracks` stay arrays of frozen records with a
discriminator, the shape `highlights` and `residueMappings` take. The parity
checks compare more than names. `embedApiParity.test.ts` asks that the Python
widget pass every prop as its trait holds it, so each member of a part arrives.
ggmsaview's `test-layer-coverage.R` compares the prop names its arguments and
its layers build, and a part needs its member paths (`labels.encoding.color`,
`nodes.labels.show`) compared the same way.

`data-layers.md` sketches `rowStrips: [{key, colors}]`. `rowPanels` with
`mark: "rect"` is that property under the name the other kinds share.

### One span mark draws domains, genes and color blocks

The domain overlay, the gene arrows in the target figure, and a block of color
over a row range are one mark: a span in row space with `x`, `x2`, `row`,
`color`, `glyph` and `label` channels. They differ in three settings.

- **The x scale.** `column` projects residue positions through the gaps, which
  `domainBands` (`model.ts:2764`) does today with `seqPosToGlobalCol`. `residue`
  draws each row in its own coordinates on one shared linear axis, so a genome
  with no alignment has an x. `residue` is only valid on a `features` row panel,
  since the alignment panel's x is the column scale.
- **The glyph.** `strand` on an `Annotation` already picks `drawGeneArrow` over
  `fillRect`, and the exon path keys on `featureType`. Neither figure needs a
  new glyph.
- **The fill.** `fillPalette` (`model.ts:2691`) assigns by accession and a
  producer cannot override it. A categorical scale on a chosen field replaces
  it, and a GFF `color=` attribute, which JBrowse and IGV both honor, overrides
  the scale per feature. The legend comes from the scale.

The data is `data.gff`, which already persists, already travels in the shared
URL, and already parses to `Annotation[]` with `id` (the row), `start`, `end`,
`strand`, `featureType` and every GFF attribute. A `features` panel reads the
same `annotationsByRow` the overlay reads. The gene figure stores nothing new;
the CLI writes the GFF and the viewer draws it.

`highlights` with `row`, `start`, `end` and `color` already draws one color
block over the alignment. It lacks a scale, so a thousand blocks cannot share a
legend. A `features` panel over `coordinates: "alignment"` with the letters
hidden covers that case, and the per-cell color matrix stays declined for the
reasons `data-layers.md` gives.

### The alignment panel's feature marks are records too

```json
"marks": [
  {
    "mark": "features",
    "filter": [{ "field": "type", "oneOf": ["modified_base"] }],
    "height": { "band": 1 },
    "encoding": {
      "color": {
        "field": "probability",
        "scale": { "type": "linear", "domainMin": 0, "domainMax": 100 }
      }
    }
  },
  {
    "mark": "features",
    "filter": [{ "field": "type", "oneOf": ["exon"] }],
    "height": 3
  }
]
```

The alignment panel draws two marks: the residue mark, a cell and its letter,
and the span mark. A row panel and a column track each had a record for the span
mark with its own `encoding`, and the alignment had none: its channels sat in
11.x `encodings` channels `featureFill` and `featureLabel` (12.0:
`encoding.color` and `encoding.text`), and its geometry followed who filled the
cells (`cellsFilledBy`). A host could not fill one feature set over the residue
colors, which base modifications over DNA reads need, or draw two feature sets
differently. `marks` is the alignment's list of span-mark records, the shape
`columnTracks` and `rowPanels` take.

- **Unset is the overlay.** `marks` left out resolves to `[{mark: "features"}]`,
  which reuses `domainBands`, `featureColors` and `featureLabels` by reference,
  so a view without the property draws as before and a row-table change
  re-resolves nothing. `[]` draws no feature in the alignment.
- **`filter`** keeps the features passing every field predicate, the shape of a
  `rows.filter` (`fieldPredicate.ts`), read off the feature table as the
  top-level `encoding.color` reads it. A feature may pass several marks and
  draws in each. The filter dialog and legend-click hides apply first.
- **`encoding`** resolves as a `features` panel's does, falling back to the
  top-level `encoding.color` and `encoding.text` and the accession palette. A
  field color is a color record, `marks[i].encoding.color`, whose values are the
  features its filter passes, so its legend lists only those.
- **`height`** is pixels or `{band}` of the row, the `height: {band: 0.8}`
  Vega-Lite and jbrowse-components give a rect mark. A row-tall span is a box
  over its cells and sets the ink of the letters on it; a shorter one is a bar
  at the row's foot. Unset follows the rule `domainUnderline` states, which is
  where `cellsFilledBy` reaches the span mark. Under the sub-row layout every
  mark's spans in a row pack into one set of lanes (`markedBands`), which is
  also what the pointer hits.
- **Draw order** is the residue cells, each mark in list order, then the
  letters, on screen and in the SVG export.

`residues` stays the residue mark's color object, outside the list, and a
`mark: "residue"` record was declined. The residue fill is only useful as the
bottom layer and the letters as the top, so a list position for them would be a
way to draw a figure wrong. `marks` lists what may sit between them.

What could join the list later: an `opacity` channel on the span mark, which
[scales-and-guides](scales-and-guides.md) lists as declined until a figure asks
for it, and a `point` kind for single sites, drawn as a dot. `markProblems`
reports any other `mark` and the record draws nothing, so an older viewer
reading a newer link draws the rest.

### The `align` transform

gggenes aligns rows on a chosen gene so that homologous neighborhoods line up.
`{ "type": "align", "on": "genE" }` shifts each row's x so that the first
feature whose `Name` is `genE` starts at zero, and a row with no such feature
keeps its own origin. A getter computes the shift once per panel and the
renderer applies it. No other transform is planned; stats stay outside the
viewer under the rule in `CLAUDE.md`.

### One row table, stored where the size rule already runs

The public property is `rowData`, a map from row name to fields. The model
serializes it into `data.treeMetadata`, the JSON string that exists today, so
the 50 kB inline limit (`model.ts:1048`, `constants.ts:85`), the
`postProcessSnapshot` strip (`model.ts:3350`) and `treeMetadataFilehandle`
(`model.ts:390`, loader at `model.ts:3227`) apply without new code. The snapshot
field keeps the name `data.treeMetadata`, which travels in existing links.

`rowDataOf(name)` becomes the single reader and replaces the three call sites
that read `?.genome` for a display label (`model.ts:1587`,
`renderTreeCanvas.ts:340`, `model.ts:2951`).

No `treeMetadata` property exists on `MSAViewer` (`MSAViewer.tsx:36-104`) and no
`tree_metadata` trait exists in Python. The row table is reachable only through
a snapshot or a filehandle today, so every row channel is blocked until step 3
adds the property.

A 5000-row table with 8 fields runs to roughly 700 kB, over the inline limit by
14x and far over the 8,192-character `?data=` request line (`docs/layers.md`).
The docs say so: a real metadata table needs the filehandle.

### A row tint draws as an overlay

CLAUDE.md requires the raster tile cache to key on every input to a cell's
color. A tint that replaced a cell background would enter `RasterSpec`
(`msaRaster.ts:17`), `rasterKeys` (`msaRaster.ts:295`) and `cellPixelFn`
(`msaRaster.ts:65`), and from there the minimap thumbnail and the `<image>`
export path. The tint draws as an alpha wash in `renderHighlights`, the path
`highlights` with `rows` already takes (`renderHighlights.ts:107`,
`renderTreeCanvas.ts:425`), and the SVG export comes through
`renderPersistentHighlights`.

That path carries two defects a tint over every row would expose, and step 3
fixes both:

- `renderHighlights.ts:108-111` draws every entry of `rowIndices` in every block
  with no visible-row test, and `renderMouseover` redraws on pointer move.
- `renderTreeCanvas.ts:432` is `Math.min(...rowIndices)`. The spread throws
  `RangeError` past about 125k arguments, which `model.ts:1608-1616` already
  works around for the 230k-tip COVID tree.

### A clade is addressed by the MRCA of a tip set plus a tip count

Node ids are path-derived (`msa-parsers/src/util.ts:33`, asserted as
`node-0-1-1-0-2` in `util.test.ts:19`). A re-rooted tree repoints them, and
their length grows with depth, so the 50k-deep caterpillar in `util.test.ts:31`
produces a single id of roughly 200 kB. `model.ts:2389` already clears
`collapsed` on `replaceTree` for the same reason.

```json
"clades": [
  {
    "mrca": ["Gs/TW/TNC1/2015", "Ck/TW/a174/2015"],
    "tips": 47,
    "mark": "band",
    "color": "#fff3c4",
    "label": "2.3.4.4 H5Nx"
  }
]
```

`tips` records the leaf count the producer measured. A resolved clade whose
count differs is dropped, which turns a re-rooted tree into a missing rectangle
in place of a rectangle over the wrong clade. `residueMappings.rowLength` guards
the same failure the same way.

Resolution rules:

- Resolve against `get tree()`, never `get root()`. `root` applies `collapsed`
  and `showOnly` (`model.ts:1170-1188`), so a clade whose ancestor the user
  collapsed would disappear.
- Memoize on `data.tree`. Naive MRCA is O(tips) per clade, and N clades per
  render is visible on a large tree. One name-to-path pass serves all of them.
- Duplicate tip names collapse in `rowNamesSet` (`model.ts:1129`, a `Map` where
  the last entry wins), so an MRCA over a duplicated name is ambiguous. Drop
  those clades and list them the way `resolvedHighlights` drops unknown rows
  (`model.ts:2895`).
- A tip set whose MRCA is the root annotates the whole tree. Requiring `tips` to
  match already covers it.

A bracket does not always cover a clade. ggtree's `geom_strip(taxa1, taxa2)`
brackets every tip between two names in display order, monophyletic or not, and
the sublineage brackets beside the H5 matrix are of that kind. A `clades` record
therefore takes `range: ["Gs/TW/TNC1/2015", "Gs/TW/TN013/2015"]` in place of
`mrca`, resolved against the current leaf order, and takes only a `mark`, `band`
or `bracket`. An `op` (`collapse`, `focus` or `rotate`) names a node and needs
`mrca`. A record may carry both a `mark` and an `op`, since the mark draws over
the rows and the op changes the node, and one record then states the clade once.

`geom_hilight` extends its rectangle to a common right edge with `extendto` and
`align = "right"`. The rectangle here always runs to the tree area edge, which
is that setting with no option.

`op: "collapse"` and `op: "focus"` seed the existing `collapsed` array and
`showOnly` once in `afterCreate`. A parallel collapse list would miss
`get root()`, which `gappyColumns` reads its rows through, and
`renderCollapsedTriangles`, both of which read `collapsed`.

### The tree overview is a brush on the row scale

The minimap is a brush on the column domain. The inset in the H5 figure is the
same control on the row domain, and `showOnly` is already that brush: in cluster
layout a subtree is a contiguous range of tips (`xMin`/`xMax` on every node,
`hierarchy.ts:89-93`), so a rectangle on the overview maps to exactly one node,
and a click on the overview sets `showOnly` to the deepest node whose tip range
contains the click.

The overview draws `get tree()` at small scale, never the filtered `root`, so
the focused clade shows inside the whole. It draws the clade marks from step 7
as well, since the inset in the paper shows them: a `band` across its rows, and
a `bracket` as its bar in a column at the right edge, where the tree panel's
gutter puts it. A record with only an `op` draws nothing there, since the
`focus` op's rows are already the box. A 230k-branch tree cannot be redrawn per
frame, so the overview renders once to an offscreen canvas keyed on `data.tree`
and `collapsed`, the way `msaRaster.ts` keys its tiles, and each frame blits it
and strokes the `showOnly` box on top.

An earlier draft deferred a two-dimensional column overview because a figure is
an `entire` export and the overview would be chrome absent from the output it
serves. The tree inset is part of the published figure, so it exports as a group
beside the tree panel. On screen it sits in `TopArea` above the tree, where
`TreeRuler` is, with a height of its own.

### Rotated text stays outside the canvas layer

`packages/svgcanvas/src/index.ts` implements `scale`, `translate` and
`setTransform`, and no `rotate`; `RenderCtx` (`components/renderCtx.ts:7-34`)
does not list it either. Strip headers and bracket labels are chrome, so they
draw as DOM text with `writing-mode: vertical-rl` on screen and as React
`<text transform="rotate(-90 …)">` in the export, beside the canvas layer, the
way `TrackLabelsSVG` emits track names (`renderToSvg.tsx:455`). Adding
`rotate()` to svgcanvas is about six lines whenever a renderer call needs it,
since `__applyTransformation` (`index.ts:220`) already emits a matrix.

### Declined

- **Circular, fan and unrooted layouts.** They are the coordinate-system axis of
  the grammar. A shared row scale lines the panels up, and a circular tree has
  no row scale to share, so that is a different product.
- **Stats.** The viewer computes conservation and the logo today and adds no
  more; an agent computes a value and pushes it as a `columnTracks` bar or a
  `rowPanels` strip.
- **A per-cell color matrix.** See `data-layers.md`.

## The work, in order

### 1. Stable ids on the SVG panels

`renderToSvg.tsx:148` rewrites each `<g data-layer="…">` into a bare `<g>`. Emit
`<g id="tree-panel">`, `msa-panel` and `tracks-panel` there, and add `id=` to
the React-emitted minimap and legend groups. Leave the `clipPath` ids namespaced
by `model.id`, which keeps two viewers on one page from colliding and is why the
CLI pins `id: 'msaview-export'` (`packages/cli/src/export-svg.ts:79`). A figure
can then be taken apart in Illustrator or svgutils.

No model change, no parity surface. Half a day. Test: two different `model.id`
values produce the same panel ids. Shipped 2026-09-16.

### 2. Internal node labels

`parseNewick.ts` pins `postParenNumeric: 'name'` so that `((A,B)95,(C,D)80);`
reads 95 as a label, and `generateNodeIds` keeps it. The value sits in
`node.data.name` and reaches the click map through `renderNodeBubbles`
(`renderTreeCanvas.ts:265`); nothing draws it.

Add `renderNodeLabels` over `forEachNodeInBlock` (`renderTreeCanvas.ts:42`) and
a `drawNodeLabels` property on the tree model (12.0: `nodes.labels.show`). Gate
on `node.height >= 1 && name !== id`: `withId` sets `name: node.name || id`
(`msa-parsers/src/util.ts:21`), so an unlabelled internal node reports its id as
its name and an ungated pass prints `node-0-1-1` across the tree.
`renderCollapsedTriangles` already carries this guard.

About 60 lines, and the SVG export comes with it because `renderTreeCanvas` is
the shared path (`renderToSvg.tsx:299`). Half a day. Shipped 2026-09-16 as
`drawNodeLabels`, a tree toggle beside `drawNodeBubbles` with no parity surface
(12.0: `nodes.labels.show` and `nodes.show`).

### 3. Scales, `rowData`, `tipLabel` and `rowTint`

In 12.0 the channels are `labels.encoding.color`, `rows.color`,
`branches.encoding.color`, `nodes.encoding.color` and the top-level `encoding`;
the steps below record the 2026-09 names.

The gate for steps 5 through 11.

- `packages/lib/src/scales.ts`, new: `resolveScale(spec, values)` returning
  `{ colorOf, legend, kind }`. Continuous scales wait for a caller.
- `ggplotPalettes.ts`: export the palettes by name, keeping the default export
  that `createPaletteMap.ts:3` consumes. Give `createPaletteMap` an optional
  palette argument so the domain palette and a named palette share one
  implementation.
- `model.ts`: the `rowData` property and the `encodings` array (12.0: the part
  members), `rowDataOf(name)`, `rowFields`, and `resolvedEncodings`, which
  resolves each scale once per change of inputs (12.0: `labelColorScale`,
  `rowColorScale`, `branchColorScale` and `nodeColorScale`).
- `renderTreeLabels` (`renderTreeCanvas.ts:358`): color from the `tipLabel`
  channel.
- `rowTint`: the alpha wash over the culled overlay, across the tree gutter and
  the alignment. Closes the row-group-coloring idea.
- Fix the two overlay defects listed above.
- Parity: `MSAViewer.tsx`, `USAGE.md` (pinned by `MSAViewer.docs.test.ts`),
  `msaview.R` plus a `layers.R` entry (pinned by `test-layer-coverage.R`), and
  the Python trait plus `src/render.ts` (pinned by `test_traits.py`).

R takes the table as a data frame through `geom_msa_rowdata(df)` and the scale
through `scale_row_color(field, channel =, range =)`, since a ggtree user
already holds `tibble(label =, trait =)`. Row names need `sanitize_names`
applied to the table's **keys**, and a `convert_*` beside `convert_highlights`
and `convert_column_tracks`; `test-names.R` exists because a missing conversion
draws nothing and reports nothing.

Leave `rowData` and `encodings` out of `preservedOnReset` (`model.ts:194`). An
encoding naming a field of the previous file would color nothing.

Roughly 450 lines plus 250 of test. Three days. Shipped 2026-09-16: `scales.ts`,
`rowData` over `data.treeMetadata`, `encodings`, `resolvedEncodings`,
`tipLabelColors`, `rowTints`, both overlay fixes, and all four wrapper surfaces.
The `treeMetadata` getter is gone; `rowDataOf` replaces it. In 12.0
`tipLabelColors` is `labelColors` and `rowTints` is `rowColors`.

### 4. One legend for every scale

`AnnotationLegend.tsx` and `LegendSVG` (`renderToSvg.tsx:228-282`) are two
renderings of one list: `visibleDomainTypes` (`model.ts:2731`) plus
`fillPalette` (`model.ts:2691`). Add
`model.legends: { id, title, entries: {label, color}[] }[]` and have both read
it, with the domain key as the only producer. That commit changes no behavior.
Then add each categorical scale from step 3 as a producer, and give the
on-screen overlay a stacking rule, since it is one
`position: absolute; top: 4; right: 4` box today. `getLegendWidth` and
`legendHeight` (`renderToSvg.tsx:39-50`) measure across all of them.

The collapse toggle is `legend.show` (12.x's `showDomainLegend`, which the lift
reads). It sits in `preservedOnReset` and travels in shared URLs.

One day. From here on every scale, on any panel, has a legend without further
work. Shipped 2026-09-16 as `model.legends`, with `legendRows` behind both
renderings: the domain key first, then one legend per field an encoding reads,
titled by the field.

### 5. The `branch` channel

In 12.0 this is `branches.encoding.color`.

One post-order pass over `get tree()` per change of `rowData` and the encoding,
storing on each internal node the shared value of its tips or nothing.
`renderTree` (`renderTreeCanvas.ts`) reads it when it strokes the edge from a
node to its parent, in the color the resolved scale gives that value. The pass
memoizes with `resolvedEncodings` from step 3, and the legend is the same one
the `tipLabel` channel over the same field produces, so a figure that colors
labels and branches by lineage lists lineage once. Half a day. Shipped
2026-09-16 as `model.branchColors`, a map from node id to color that
`renderTree` and `renderCollapsedTriangles` read.

### 6. `featureFill`, `featureLabel` and GFF `color=`

In 12.0 these are the top-level `encoding.color` and `encoding.text`.

The `featureFill` channel resolves a scale over a field of the feature table,
and `fillPalette` becomes the fallback when no encoding names one. A GFF
`color=` attribute overrides per feature. `featureLabel` names the field drawn
inside a span when it fits, with the same measure-then-draw test the exon number
uses (`renderBoxFeatureCanvasBlock.ts:117`), so a gene arrow carries its name.
Both apply to the alignment overlay first, and step 9 reads the same resolution.

Closes `data-layers.md` item 3. One day. Shipped 2026-09-16: `featureFill`,
`featureLabel` and `Annotation.color` from a GFF `color=`, with the domain
legend listing the scale's values under the field's name.

### 7. MRCA and the clade highlight rectangle

`mrca(hierarchy, names)` in `hierarchy.ts`, iterative for the reason that file
states. The rectangle runs from `getNodeX` (`renderTreeCanvas.ts:71`) to the
tree area edge across `[node.xMin!, node.xMax!]`, the span `layoutTree` sets. A
clade spanning 500 rows crosses many `blocksY`, so the rectangle draws in every
block whose range intersects it, clipped by the block. One day.

Shipped 2026-09-16 as the `clades` property with the `highlight` mark, reaching
all four wrappers. `resolvedClades` gives each clade the rows it covers, and
`nodeCoveringRows` (`hierarchy.ts`) descends to the node the rectangle starts
at, so a block places it in the tree's depth rather than a traversal. The
alignment band comes through `renderHighlights`, the path the row sets take.
`bracket`, `collapse` and `focus` stay in step 11.

### 8. The `rowPanels` container and the `strip` kind

`components/rowpanels/`: `RowPanels.tsx` mounting one canvas per record,
`renderRect.ts`. Mount between `TreePanel` and `VerticalResizeHandle` in
`MainArea` (`MSAView.tsx:103-108`).

- Subtract the panels' total width in `msaAreaWidth` (`model.ts:1198`). That
  getter feeds `blocksX`, `showHorizontalScrollbar`, `msaCanvasWidth`, the
  minimap width and `fitHorizontally`.
- Use `blocksY` and `getVisibleLeaves` as `TreeCanvasBlock` does. The panel is
  3.7M pixels tall at 230k rows.
- Portal any cell tooltip. The scroll transform is a containing block
  (`TreeCanvasBlock.tsx:156-169`).
- Give the headers their own band. `TopArea` (`MSAView.tsx:20-28`) holds
  `TreeRuler` and `Minimap`, whose height moves with `showHorizontalScrollbar`.
- Keep row panels out of the track machinery. `BasicTrackModel`
  (`types.ts:19-30`), `drawTrackBlock`'s `-offsetX` transform
  (`drawTracks.ts:340`), `tracks`, `heightKey` and `hideGaps` are all column
  space.
- `renderToSvg.tsx` needs a third `ClipGroup` and a correction to the four
  `translate(${treeAreaWidth} …)` sites at :209, :218, :357 and :439.
- Parity across the four wrappers, as in step 3.

About 350 lines plus 150 of test. Two days, and it closes the `gheatmap`.

Shipped 2026-09-16 as the `rowPanels` property with the `strip` kind, reaching
all four wrappers. `resolvedRowPanels` gives each strip its color per row name,
its pixel column and its legend entries, and `rowPanelsWidth` comes out of
`msaAreaWidth`, which moves the alignment, the minimap and the tracks right by
the strips. The headers share the top band with the tree ruler and the minimap,
as DOM text on screen and `rotate(-90)` in the export, each clipped to the
band's height. `renderStrip.ts` is the one draw path, and the export adds a
`rowpanel-<index>` clip group per panel between the tree and the alignment.

### 9. The `features` kind and the `align` transform

A `features` row panel draws `annotationsByRow` with the span mark from
`renderBoxFeatureCanvasBlock.ts`, extracted so the alignment overlay and the
panel call one function with a different x mapping. `coordinates: "alignment"`
reuses `domainBands`. `coordinates: "sequence"` maps `start`/`end` through a
linear scale over the widest row after `align`, with `width` on the record as
the panel's pixel width. Lane packing reuses `packDomainLanes`
(`components/msa/packDomainLanes.ts:13`), generalized from
`Omit<DomainBand, 'lane' | 'laneCount'>[]` to
`<T extends { startCol: number; endCol: number }>`; a second packer is not
needed. The fill and the label come from step 6.

Shipped 2026-09-16 as the `features` kind and the `align` transform, reaching
all four wrappers. `drawFeatureSpans.ts` is the one span mark: the overlay and
the panel each give it an x mapping, the colors, the labels and a row geometry.
`resolvedRowPanels` resolves a panel's spans to panel pixels,
`coordinates: "sequence"` mapping the extent every row covers, after the shift
`featureAlignShifts` gives it, onto the panel width. A record's own `encoding`
resolves the way the top-level `encoding` does and falls back to it, and its
legend merges by field. The domain key lists nothing at zero columns, so a tree,
a GFF and a `features` panel draw the gene figure with one legend and no
alignment.

A panel's `filter` is a mark's: `readFilters` in `alignmentMarks.ts` keeps the
tests that read for both, `featurePanelSpans` draws the passing bands or
features, and the panel's color record carries the filter, so its scale takes
its values and its legend from the passing features. A panel naming no fill
lists the domain key for the accessions its passing features carry, and
`legends` lists under that key every accession a mark or a panel draws. Under
`coordinates: "sequence"` the extent covers the passing features.
`featureAlignShifts` anchors on every drawn feature, so a row shifts by its
`align` feature where the filter leaves it out, and one shift map serves every
panel aligning on that name. `panelFilterWarnings` names a test left out, or a
member that is not a test, in `dataWarnings` as `rowPanels[i].filter[j]`.

A tree with no alignment already boots: `dataInitialized` is
`!!(self.data.msa || self.data.tree)` (`model.ts:2254`), and `numColumns` of 0
is guarded at `model.ts:2656` and `model.ts:3077`. With `msa` absent the
alignment panel has zero width and the features panel fills the space.

About 250 lines. Two days, and the gene figure is complete.

### 10. The tree overview

`components/tree/TreeOverview.tsx` and `renderTreeOverview.ts`, with the
offscreen cache described above. A `showTreeOverview` property, off by default,
and an `overviewHeight`. Click sets `showOnly`; a second click on the same box
clears it, matching the existing focus toggle. Export as
`<g id="tree-overview">` above the tree panel. One day.

Shipped 2026-09-16 as `showTreeOverview` and `overviewHeight`, with a checkbox
in the tree settings menu. `treeOverviewLayout` lays the whole tree out in
tip-index space from `tree` with the collapses applied and the focus left out,
so one layout serves any band size, and `treeOverviewHit(y)` reads the tip rows
under a pixel and returns the deepest subtree covering them, lifting off a tip
so a click never leaves one row on screen. `treeOverviewImage` holds the tree
and the clade marks on an offscreen canvas keyed on the values behind the
layout, and each frame blits it and strokes the focus box and the hovered
candidate on top. `drawTreeOverview` drops a branch that moves less than a pixel
on both axes: of the 524286 branches in a 262k-tip tree, about 510 are drawn
into a 400x120 band.

### 11. Clade brackets, collapse and focus

The bracket needs `treeAreaWidth` to reserve a right gutter or it lands under
the first row panel. Draw the label horizontally, as ggtree does where it fits.
The `collapse` and `focus` ops seed `collapsed` and `showOnly` per the decision
above. Seeding a collapse rebuilds the raster tile cache at load, since
`collapsed` changes `leaves` and `leaves` keys `rasterKeys`
(`msaRaster.ts:298`).

One day, and the H5 figure is complete.

Shipped 2026-09-16 as the `bracket`, `collapse` and `focus` marks.
`cladeGutterWidth` carves the gutter out of the right of the tree area, so the
tip labels and the tree both give way to it and the bar lands clear of the row
panels. `renderCladeBrackets` draws the bar on the tree canvas, which the export
shares, and the label is DOM text in `CladeLabels.tsx` on screen and a `<text>`
from `CladeLabelsSVG` in the export, turned on its side for a clade shorter than
the font. The seeding runs once in `afterCreate`, so an expand sticks for the
session.

## Sequence

Steps 1 through 11 run about two and a half weeks. Steps 1, 2, 4, 5 and 7 each
ship on their own with nothing owed afterwards, so the sequence is safe to
interrupt. Steps 1 and 2 can run beside step 3, since they touch
`renderToSvg.tsx` and a new function in `renderTreeCanvas.ts` and step 3 touches
`model.ts`, `renderTreeLabels` and `renderHighlights.ts`.

Building step 8 before step 3 ships a second palette resolver and a second
legend source, and then needs deprecating across six surfaces. Building step 6
before step 4 designs the legend around domain accessions alone and reshapes it
when a second producer arrives.

## Tutorials

Each step produces its data outside the viewer, so each one has a tutorial.
`docs/tutorials/notebook_flu_drift.md` already builds an influenza alignment and
tree, which makes the H5 surveillance figure the end of that sequence: segment
lineages as a `rowData` table, `strip` panels for the matrix, MRCA clades for
the brackets, and an SVG export. The gene figure gets a tutorial of its own:
NCBI Datasets for the genomes, a GFF per genome trimmed to the neighborhood, a
tree from a marker gene, and a `rowPanels` record with `align`.
