# Data layers

Every field below is a property of the `MsaView` model, so a host can write it
into the standalone app's `#data=` URL, pass it to `MSAModelF().create`, set it
through `MSAViewer` props, or give it to the R widget. The viewer draws each
layer as given, keeps it in a shared URL, and includes it in the SVG export.
Wherever a layer names a row, positions are that row's residues, 1-based and
inclusive, as in GFF, and the viewer projects them through the alignment's gaps.
Without a row, positions are alignment columns.

**Every figure below links to the app in the state it shows.** Each one is an
`MsaView` snapshot. To open one, put its JSON in `#data=`, either bare or
wrapped as `{"msaview": {...}}`, the form the app writes back to the address
bar. The JSON can go in as typed:

```
https://gmod.org/JBrowseMSA/demo/#data={"type":"MsaView","msaFilehandle":{"uri":"data/p53/p53-vertebrates.afa"},"relativeTo":"Human"}
```

A script can URL-encode it instead. The encoded link survives a chat message or
a markdown file that would cut a link short at a quote or a space:

```js
const snapshot = {
  type: 'MsaView',
  data: { msa: '>human\nMKAANSE\n>mouse\nMKA-NSE' },
}
const url = `https://gmod.org/JBrowseMSA/demo/#data=${encodeURIComponent(JSON.stringify(snapshot))}`
```

The [user guide](https://gmod.org/JBrowseMSA/guide#link-to-a-view) covers what
else a link needs: file URIs, CORS, and the size limit on inline data.

## Shorthand

A link or a script can write a view in short forms, which `expandSpec` (exported
from `react-msaview`) turns into the snapshot. The app's `#data=` and
jbrowse-plugin-msaview's session spec both apply it, and a full snapshot passes
through unchanged.

```json
{
  "type": "MsaView",
  "msa": "https://gmod.org/JBrowseMSA/demo/data/p53/p53-vertebrates.afa",
  "tree": "https://gmod.org/JBrowseMSA/demo/data/p53/p53-vertebrates.nh",
  "query": "Human",
  "highlights": ["102-292 DNA-binding", 175, 248, 273],
  "region": "170-290",
  "columnTracks": [
    {
      "name": "ClinVar",
      "color": "#c0392b",
      "encoding": { "y": { "scale": { "domainMax": 8 } } },
      "start": 104,
      "values": [2, 1, 0, 0, 2, 4]
    }
  ]
}
```

[Open this view in the app][live-layers-shorthand].

| Short form                 | Expands to                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| `msa`                      | `msaFilehandle` for a url, `data.msa` for text spanning more than one line                      |
| `tree`                     | `treeFilehandle` for a url, `data.tree` for newick text starting with `(`                       |
| `query`                    | `relativeTo`, and the `row` of every highlight, region and column track that names none         |
| a highlight `175`          | residue 175 of the query row, labeled with its letter and number, "R175"                        |
| a highlight `"102-292 DB"` | residues 102-292 labeled "DB"; `"248"` is residue 248 and `"248 hotspot"` labels it             |
| `region: "170-290"`        | `{row, start: 170, end: 290}`                                                                   |
| a column track's `id`      | taken from `name` when absent, "ClinVar pathogenic" becoming `clinvar-pathogenic`               |
| a column track's `mark`    | `bar` for a list of `values`, `text` for a string, `link` for `arcs`, `features` for `features` |
| a column track's `start`   | the position its `values` begins at, so leading zeros or blanks stay out of the link            |
| a column track's `color`   | `encoding.color: {value}` on a rect or features track, `encoding.color: {value}` on the others  |

Without `query`, the same highlight forms are alignment columns and a single one
gets no label. `"row": null` on an object entry takes it off the query row onto
alignment columns. A highlight's `label` may name `{residue}` and `{position}`,
which the viewer fills from the row's letter at `start`: `175` expands to the
label `{residue}{position}`. A malformed string, such as `"R175"` or
`"170..290"`, opens the view on an error naming it.

## columnTracks

A track above the alignment, supplied as data. `mark` picks what it draws: `bar`
and `rect` read `values` as a list of numbers, `text` reads `values` as a
string, `link` reads `arcs`, `features` reads `features`. `row` makes any of
them index that row's residues instead of alignment columns, so the first one is
residue 1 and the viewer fills in the row's gaps. A data track appears in the
Tracks menu, toggles like any other, and exports to SVG.

[![](media/layers-columntracks.png)][live-layers-columntracks]

Preproinsulin across nine vertebrates, with all three kinds over the Human row:
Kyte-Doolittle hydropathy as bars, the chain each residue belongs to as
characters, and the three disulfide bonds of UniProt P01308 as arcs. B7-A7 and
B19-A20 reach across the C peptide that processing cuts out.

```json
{
  "type": "MsaView",
  "data": { "msa": ">human\nMKAANSE\n>mouse\nMKA-NSE" },
  "columnTracks": [
    {
      "id": "dnds",
      "name": "dN/dS",
      "mark": "bar",
      "values": [0.1, 0.4, 1.8, 0.2, 0.3, 0.1],
      "encoding": {
        "y": { "scale": { "domainMax": 2 } },
        "color": {
          "scale": {
            "type": "threshold",
            "domain": [1],
            "range": ["#2c7fb8", "#d7301f"]
          }
        }
      },
      "row": "human"
    },
    {
      "id": "frame",
      "name": "Codon frame",
      "mark": "text",
      "values": "1231231",
      "encoding": {
        "color": {
          "scale": {
            "domain": ["1", "2", "3"],
            "range": ["#ddd", "#bbb", "#999"]
          }
        }
      }
    },
    {
      "id": "disulfides",
      "name": "Disulfide bonds",
      "mark": "link",
      "arcs": [
        { "start": 31, "end": 96 },
        { "start": 43, "end": 109 }
      ],
      "encoding": { "color": { "value": "#b8860b" } },
      "row": "human"
    }
  ]
}
```

| Field            | Kind      | Meaning                                                                                                                         |
| ---------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `id`             | all       | Unique key. The Tracks menu and `tracks` use it                                                                                 |
| `name`           | all       | Label beside the track, and the title of its legend when `legend.title` is unset                                                |
| `values`         | bar, rect | One number per column, or per residue of `row`; `null` draws nothing                                                            |
| `values`         | text      | A string of one character per column, or per residue of `row`                                                                   |
| `encoding.y`     | bar       | `{scale: {type, domainMin, domainMax, domainQuantile}}`, how a value maps onto the bar's height                                 |
| `encoding.color` | bar, rect | `{value}`, one color, or `{scale, legend}`, a color per value                                                                   |
| `encoding.color` | text      | `{value}`, or `{scale, legend}` over the upper-case characters, painted as cells while `residues` has a `fill`, else as letters |
| `encoding.color` | link      | `{value}`, or `{scale, legend}` over each arc's `value`                                                                         |
| `arcs`           | link      | `{start, end, color?, value?, name?}` pairs; each end is a column or a residue                                                  |
| `features`       | features  | `{start, end, strand?, ...}` spans; see [the features track](#the-features-track)                                               |
| `row`            | all       | Row name whose residues the values or characters index                                                                          |
| `height`         | all       | Pixel height (default 40 for a bar, 12 for a rect, 50 for a link, the row height for text, 18 per lane for features)            |

A `link` draws each pair as a dome inside the track: a curve rising from one end
to the other, with its apex at a height that grows with the square root of the
span, so the widest pair reaches the top of the track. A jbrowse-components link
keeps its curve inside its band the same way under its default `interpolate`,
`dome`, so a link track here takes no `interpolate`.

A `row` on a link track carries both ends of every arc, so a contact map
computed in a protein's own numbering lands on the alignment without conversion.
The viewer draws arcs on one baseline in the order given, and a `color` on an
individual arc overrides the track's and its scale's, as a GFF `color=`
attribute does, so one track can separate nested helices from a pseudoknot. The
tooltip over an arc's stroke lists the arcs under the pointer, each with its
`name` and its two ends as given, and those arcs draw at 2px while the pointer
is on them.

### Column track scales

`encoding.color` on a column track is [the color object](#the-color-object),
with the track's own values in place of a field: a bar's or a rect's numbers,
each arc's `value`, a text track's characters. It holds one color as
`{"value": "#6a51a3"}`, or a `scale` and a `legend` that read the values. A
`{value}` keeps the object one color even beside a `scale`, and a `name` beside
it lists that color as one legend row, titled by `legend.title` or else the
track's `name`, while the track is shown. Unset, a bar draws grey and a link in
the theme's text color, and the [shorthand](#shorthand) `color` writes the
`{value}`.

The dN/dS bar above reads its values through a threshold at 1, so a codon above
1 draws red and one below draws blue, and the legend lists the two intervals. A
scale over the track's values lists a legend while the track is shown, titled by
`legend.title` or else the track's `name`, and two tracks declaring the same
scale and title share one legend and one set of colors.
[Scale problems](#scale-problems) name the record as
`columnTracks[0].encoding.color`.

A `rect` track draws one cell per column, the full track height, in the color
`encoding.color` gives its value, which makes a heatmap row of a per-residue
score: AlphaFold's pLDDT, a disorder prediction, a hydropathy scale. A column
with no value draws nothing. A rect with no `encoding.color` reads its values
through the default ordinal scale, one color per distinct value, and its legend
notes that `scale: {"type": "linear"}` draws them on a ramp.

```json
{
  "id": "plddt",
  "name": "pLDDT",
  "mark": "rect",
  "row": "human",
  "values": [96.2, 94.8, 71.3, 48.0, 33.5],
  "encoding": {
    "color": {
      "scale": {
        "type": "threshold",
        "domain": [50, 70, 90],
        "range": ["#ff7d45", "#ffdb13", "#65cbf3", "#0053d6"],
        "names": ["very low", "low", "confident", "very high"]
      },
      "legend": { "title": "pLDDT" }
    }
  }
}
```

A link track's scale reads each arc's `value`, such as a contact probability,
and an arc with no `value` draws in the track's color. Under
`scale: {"type": "identity"}` a link track reads each arc's own `color`, so
`domain` and `scale.names` give the arcs' colors a legend, as they give a GFF's
`color=` one. On a bar, rect or text track an identity scale paints each value
that names a color and leaves the rest undrawn.

`encoding.y.scale` is the value scale of a `bar` row panel's `encoding.x`,
mapping a bar's value onto its height. A `linear` scale, the default, draws
`domainMin` (default 0) at no height and `domainMax` (default 1) at the full
height, so values are fractions of 1 until `domainMax` says otherwise. A `log`
scale spaces the values by orders of magnitude and takes an unset end from the
track's positive values, clipped at `domainQuantile` as a color ramp's end is. A
value past an end draws at that end, and a value at or below 0 on a log scale
draws no bar.

Hovering a bar or a rect prints the value as given, and hovering an arc's end
prints each partner with its `value`.

An RNA Stockholm file needs no link track, because `#=GC SS_cons` already pairs
the columns. The viewer draws a **Base pairs** track from it and gives
pseudoknot pairs their own color. WUSS writes a pseudoknot pair as `A`/`a`
because it crosses a helix, and brackets can only nest.

A track over 50 kB serialized stays in the live model but leaves the snapshot,
under the same [size rule](https://gmod.org/JBrowseMSA/guide#link-to-a-view)
that applies to inline alignments. The demo app raises the limit to 1 MB, as
much as its links hold, and `MSAModelF({ maxInlineSnapshotBytes })` sets it for
another host. To go past it, host the values and set them at runtime with
`model.setColumnTracks(...)`.

### The features track

A `features` track draws spans over the columns with the mark a `features` row
panel draws in each row: an arrow where a span carries a `strand`, a box
otherwise, labeled where the text fits. Spans that overlap pack into lanes, and
the track is 18 pixels tall per lane until a `height` or a drag sets it.
Secondary-structure blocks, the Pfam domains of the reference row and the exons
along a DNA alignment each make one.

The insulin example in the examples catalog draws two: the precursor's signal, B
chain, C peptide and A chain from UniProt P01308, and the helices and strand
UniProt takes from PDB 3W7Y.

```json
{
  "id": "ss",
  "name": "Secondary structure",
  "mark": "features",
  "row": "Human",
  "features": [
    { "start": 33, "end": 43, "type": "helix" },
    { "start": 48, "end": 50, "type": "strand", "strand": "+" },
    { "start": 91, "end": 97, "type": "helix", "color": "#9467bd" }
  ],
  "encoding": {
    "color": {
      "field": "type",
      "scale": {
        "domain": ["helix", "strand"],
        "range": ["#e15759", "#edc948"]
      },
      "legend": { "title": "Secondary structure" }
    },
    "text": { "field": "type" }
  }
}
```

| Field      | Meaning                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| `features` | spans with a `start` and an `end`, 1-based and inclusive, in columns or in residues of `row`                |
| `encoding` | `{color: {field, scale, legend}, text: {field}}` over the spans' fields, or `color: {value}`                |
| `position` | `pile` (the default) packs overlapping spans into lanes; `strandpile` puts forward spans above reverse ones |

A span's `strand` of `+` or `-` draws it as an arrow pointing that way. A span's
own `color` wins over the scale and the track's `encoding.color`, as a GFF
`color=` attribute does, so the last helix above draws purple. Every other
field, such as `type`, `name` or a host's own `source`, is one the encoding
reads, as a string.

`encoding.color` is the color object of a `features` row panel. A track naming
no `encoding.color` or `encoding.text` reads the top-level
[`encoding`](#encoding), and its spans join the feature table's values under
that scale. While the track is shown its scale lists a legend, titled by
`legend.title` or else the field, and a track and a panel declaring the same
scale share one legend and one set of colors. A value the scale gives no color
draws grey. `encoding.text` names the field drawn inside each span.

Hovering the track lists every span at that column with its fields. Hiding gappy
columns moves each span onto the visible columns, shrinks one that crosses
hidden columns, and drops one lying on hidden columns alone. An end past the end
of `row` clamps to its last residue.

## tracks

Which tracks above the alignment show, and how tall a resized one draws.

```json
{
  "tracks": {
    "conservation": { "show": false },
    "sequence-logo": { "show": true, "height": 90 },
    "plddt": { "height": 40 }
  }
}
```

| Member   | Meaning                                                   |
| -------- | --------------------------------------------------------- |
| `show`   | `false` hides the track, `true` shows one hidden at first |
| `height` | The height in px the track's divider was dragged to       |

Each entry is keyed by the track id the Tracks menu lists: `conservation`,
`property-conservation`, `sequence-logo`, `position-ruler`, `base-pairs`,
`reference-row`, `highlight-brackets`, or a `columnTracks` track's `id`.
`sequence-logo` and `position-ruler` start hidden, and every other track starts
shown.

`height` applies to a track with a divider: the conservation tracks, the
sequence logo, the base pairs, and a `columnTracks` bar, rect, link or features
track. A text track follows the row height, and the position ruler has a fixed
height. Once the alignment loads, `dataWarnings` names a key that is none of
those ids and no track of the view has, and an entry member other than a boolean
`show` and a number `height`. A built-in id is never named, whether or not the
data makes its track, so a DNA alignment keeps a `property-conservation` entry
without a notice.

The Tracks menu and each track's own menu write `show`, and a divider drag
writes `height`. A `show` back at the track's default leaves the entry, and an
entry holding neither member leaves the map, so a view at its defaults writes no
`tracks`.

React: `model.toggleTrack(id)`, `model.setTracksShown(ids, shown)` and
`model.setTrackHeight(id, px)`. `model.allTracks` lists every track and
`model.shownTracks` the ones on screen.

## highlights

A labeled band over a column range or a residue range, or a tint over a set of
rows. `label` and `color` are optional; `color` is any CSS color and paints the
band, its border, or the row tint.

[![](media/layers-highlights.png)][live-layers-highlights]

p53 across fifteen vertebrates, read as a diff against Human. The two wide bands
are UniProt domains given as residue ranges of the Human row, the six narrow
ones are the IARC hotspot residues, and the blue wash is a `rows` entry over the
five non-mammals, labeled in the tree gutter.

```json
"highlights": [
  { "row": "human", "start": 248, "end": 248, "label": "R248Q · 651/658 R" },
  { "start": 40, "end": 60, "label": "NES", "color": "rgba(0,120,255,0.25)" },
  { "rows": ["beluga", "dolphin"], "label": "frameshift carriers" }
]
```

`row` plus `start`/`end` is a residue range of that row, `start`/`end` alone is
a column range, and `rows` marks whole rows across the tree labels and the
alignment. A range that lands entirely on hidden gappy columns draws nothing;
one that straddles them shrinks to the visible part. The viewer ignores row
names that match no row.

`"mark": "bracket"` draws a range as an outline over the alignment, which keeps
the residue and domain colors under it, plus a labeled bracket in a Highlights
strip above the first row. Nested and overlapping brackets stack into lanes, and
a single residue draws as a triangle. Hovering a bracket outlines its columns; a
click selects them and a double click zooms to them. The default, `"band"`,
fills the range and labels it at the top. Hovering a cell lists every range
covering it, with its residues and its alignment columns, for either mark.
Turning the Highlights strip off draws the brackets as bands.

```json
"highlights": [
  { "row": "SARS-CoV-2", "start": 319, "end": 541, "label": "RBD", "mark": "bracket" },
  { "row": "SARS-CoV-2", "start": 437, "end": 508, "label": "RBM", "mark": "bracket" }
]
```

React: the `highlights` prop on `MSAViewer`, or `model.setHighlights(list)`. R:
`msaview(highlights = list(list(row = "human", start = 248, end = 248)))`.

For a transient highlight, such as one following a hover in a structure viewer
or a genome browser, call `model.applyHighlight(owner, list)` and
`model.clearHighlight(owner)`. They take the same shape, draw over the persisted
highlights, and stay out of the snapshot. `clearHighlight(owner)` removes only
that owner's highlights, so two sources can highlight at once. A transient
`"mark": "bracket"` joins the Highlights strip, which grows a lane where it
overlaps another, so a highlight that follows the pointer is better left a band.
A host that rebuilds its brackets on every load passes them this way to keep
them out of the shared link.

`region` takes the same coordinates and names where the view opens:
`{"row": "Human", "start": 170, "end": 290}` zooms onto those residues and
scrolls the Human row to the middle, once the alignment and any tree file have
loaded. The viewer then clears it, so a reloaded session keeps the reader's own
scroll. `model.revealRegion(region)` does the same at runtime, and
`model.zoomToRegion(region)` zooms without touching the vertical scroll.

## selection

A block of the alignment, selected: columns `start` to `end` of the file,
1-based and inclusive, across the rows `rows` names, or across every row where
`rows` is absent. The viewer draws it as a bordered blue band, and a shift-drag
in the viewer replaces it, so a link can open on a block and a script can read
back the block a person chose.

```json
{
  "type": "MsaView",
  "data": { "msa": ">human\nMKAANSE\n>mouse\nMKA-NSE\n>chicken\nMKSANSE" },
  "selection": { "start": 2, "end": 5, "rows": ["human", "mouse"] }
}
```

[Open this snapshot in the app][live-layers-selection].

`start` and `end` count every column of the file, hidden gappy ones included,
the way a column highlight does, so hiding gaps leaves the band on the same
residues. A selection that lies entirely on hidden columns draws nothing. The
header's selection menu copies the block as FASTA across those columns, gaps
kept, zooms to it, and trims the view to it.

`trimToSelection: true` hides every column outside the selection, the way
`hideGaps` hides gappy ones, and the two combine. The tracks, the highlights,
the minimap, the structure panel and the SVG export draw the remaining columns,
and the position ruler and the "Find" box keep the file's column numbers.
Clearing the selection clears the trim. The trim leaves every row in place,
since hiding rows by name would prune the tree; a `focus` op on a clade hides
rows.

The SVG export's **Selection only** choice draws the block: its columns, and the
rows from the first selected to the last in the order the view draws them.
`react-msaview-cli export-svg --selection` draws the same block from a `--spec`
or `--props` that holds a selection, and an export of a snapshot with
`trimToSelection` draws only the selected columns.

React: the `selection` and `trimToSelection` props on `MSAViewer`, with
`onSelectionChange` reporting each change the reader makes, or
`model.setSelection(block)` and `model.setTrimToSelection(true)`. R:
`msaview(selection = list(start = 2, end = 5, rows = c("human", "mouse")))` or
`geom_msa_selection(2, 5, rows = c("human", "mouse"))`, with
`input$<id>_selection` in Shiny. Python: the `selection` trait, which the widget
also writes back, and `trim_to_selection`.

## relativeTo

The name of a row to read every other row against. With one set, the viewer:

- draws a residue matching the reference row's residue in its column as a dot on
  a grey cell, so only the differences keep their color
- draws a gap matching the reference row's gap as that gap on a grey cell, so in
  a column where the reference has `-`, a row holding `-` reads apart from a row
  holding `.`
- repeats the reference row as a track pinned above the alignment, so it stays
  in view while the rows under it scroll; the row keeps its place in the tree
- numbers the position ruler and the track tooltips in the reference row's own
  residues, or in its [`rowCoordinates`](#rowcoordinates) where it has a record,
  and reads a number typed into the **Go to row or column** box as one of them

```json
{
  "type": "MsaView",
  "data": { "msa": ">human\nMKAANSE\n>mouse\nMKA-NSE\n>chicken\nMKSANSE" },
  "relativeTo": "human"
}
```

[Open this snapshot in the app][live-layers-relative-to].

Two settings read the columns where the reference row has a gap:

- `consensusInGaps` draws a residue matching its column's consensus there as a
  dot on a pale purple cell, the color a genome browser draws an insertion in.
  An insertion most rows share then reads as one band, and the rows whose
  residues differ inside it keep their color. The consensus is the column's
  commonest residue, held by at least two rows and by more than half of its
  residues.
- `keepReferenceColumns` makes hiding gappy columns keep every column the
  reference row has a residue in, so `allowedGappyness` hides only columns the
  reference lacks, such as an insertion one read carries.

jbrowse-plugin-tview turns both on, through the host `defaults` of `MSAModelF`.

The pinned track's id is `reference-row`, so
`"tracks": { "reference-row": { "show": false } }` keeps the dots and drops the
copy. In the shorthand, `query` sets `relativeTo` and also names the row whose
residues the highlights count.

React: the `relativeTo` prop on `MSAViewer`, or `model.drawRelativeTo(name)`. R:
`msaview(relative_to = "human")` or `+ stat_msa_diff("human")`. Python: the
`relative_to` trait.

## rowCoordinates

The coordinate system a row's residues are numbered in. A record says that
residue 1 of `row` is position `start` of the sequence `name`, as for a
reference row cut from chrX at base 146,993,531, or a protein row that begins at
residue 120 of its protein.

```json
{
  "type": "MsaView",
  "data": {
    "msa": ">reference\nACGTACGTACGT---ACGTACGTACGTACGTACGT\n>read\nACGTACGTACGTTTTACGTACGTACGTACGTACGT"
  },
  "relativeTo": "reference",
  "rowCoordinates": [
    { "row": "reference", "name": "chrX", "start": 146993531 }
  ],
  "tracks": { "position-ruler": { "show": true } }
}
```

[Open this snapshot in the app][live-layers-row-coordinates].

| Field   | Meaning                                                                                 |
| ------- | --------------------------------------------------------------------------------------- |
| `row`   | The row whose residues the record numbers                                               |
| `start` | The position of the row's first residue                                                 |
| `name`  | The sequence the positions are on, printed before them; the row's own name where absent |

With a record for the `relativeTo` row, the position ruler puts its ticks at
round positions of that row, 146,993,540 and 146,993,550, each over the column
its residue occupies. A column where that row has a gap, such as an insertion
another row carries, gets no tick. The step between ticks is 1, 2 or 5 times a
power of ten, the smallest that keeps the widest label 12 px clear of the next,
and the labels print with thousands separators. Hidden columns can pack two
ticks closer than that, and the ruler then leaves out the second.

Each row's record also numbers:

- the track tooltips, which name the column `chrX:146,993,540`
- the readout in the header for the row under the pointer
- the **Go to row or column** box, which reads a bare number as a position of
  the `relativeTo` row, `chrX:146,993,540` as a position on the row whose record
  names `chrX` (the `relativeTo` row first), and `row:N` as a position in that
  row's coordinates, with or without the separators

Every position a layer writes stays a residue of its row, counted from 1 at the
row's first letter: `highlights`, `features`, `region`, a `columnTracks` track's
`row`, and the `residue` of the cell `onCellHover` reports. A position converts
to a residue as `position - start + 1`, which
`model.residueAtPosition(row, position)` computes.

A row without a record numbers its residues from 1. Where several records name
one row, the last applies. A record does not turn the ruler on; the `tracks`
entry above does.

React: the `rowCoordinates` prop on `MSAViewer`, or
`model.setRowCoordinates(records)`. Python: the `row_coordinates` trait.

## clades

A clade of the tree with a mark drawn over it, an op applied to its node, or
both. `mark` draws over the clade's rows, as `highlights[].mark` does over
columns:

- `band` fills the rows behind the clade with a translucent rectangle, running
  from the clade's common ancestor to the right edge of the tree area and on
  across the alignment, which is ggtree's `geom_hilight`.
- `bracket` draws a vertical bar beside the clade's rows carrying the record's
  `label`, which is ggtree's `geom_cladelab` and, over a `range`, `geom_strip`.

`op` changes the tree at load:

- `collapse` collapses the clade, the way the branch menu's "Collapse clade"
  does.
- `focus` opens the viewer on the clade alone, the way "Show only this clade"
  does.
- `rotate` swaps the order of the clade's children, the way "Rotate clade" does,
  which is ggtree's `rotate`. The rows follow the tips.

[![](media/layers-clades.png)][live-layers-clades]

46 TEM beta-lactamase alleles. The seven-tip clade at the top carries a `band`
and a `bracket` over the same `mrca`; the clade under it carries a `collapse` op
and draws as a triangle labeled with its six tips. Tip labels take their color
from `labels.encoding.color` over the phenotype field.

```json
"clades": [
  {
    "mrca": ["Gs/TW/TNC1/2015", "Ck/TW/a174/2015"],
    "tips": 47,
    "mark": "band",
    "color": "#fff3c4",
    "label": "2.3.4.4 H5Nx"
  },
  {
    "mrca": ["Gs/TW/TNC1/2015", "Ck/TW/a174/2015"],
    "tips": 47,
    "mark": "bracket",
    "color": "#b45309",
    "label": "2.3.4.4 H5Nx"
  },
  { "mrca": ["Dk/VN/1/2012", "Ck/VN/14/2012"], "tips": 6, "op": "collapse" }
]
```

`mrca` names tips whose most recent common ancestor is the clade, and the mark
covers every tip under that ancestor. Two names are enough for a clade of any
size, and a name the tree does not have, or has twice, drops the record.

`tips` is the leaf count the producer measured. The viewer counts the leaves
under the ancestor it resolved, and a count that differs drops the clade, so a
re-rooted or re-estimated tree loses the mark instead of drawing it over a
different clade.

`range` takes the two ends of a run of tips in display order, in either order,
and covers every tip between them, monophyletic or not. Its `tips` is checked
against the length of the run:

```json
{ "range": ["Dk/VN/1/2012", "Ck/VN/14/2012"], "tips": 6, "mark": "band" }
```

`color` is any CSS color, defaulting to a light yellow. A band's color carrying
no alpha of its own draws at 60% opacity, so the branches and the residues under
it stay readable. A bracket draws its bar and its label in that color at full
strength, and takes the theme's text color without one.

The bracket gutter is at the right of the tree area, between the tip labels and
the first row panel or the alignment, as wide as the bar plus the widest label
at the font of a 16px row, to a limit of 140px, past which a label is cut with
an ellipsis. A label draws at the tree font up to that size, so taller rows keep
it whole. A label reads across the rows where they are taller than its font, and
runs up the bar where they are not. A `band` record carrying a `label` draws it
the same way, with no bar.

The `collapse`, `focus` and `rotate` ops seed the viewer's own `collapsed`,
`showOnly` and `rotated` lists when the tree resolves, so `hideGaps` counts the
rows that remain exactly as when the user collapses a clade by hand. An op names
a node, so it needs `mrca`: a `range` record takes only a `mark`, and
`dataWarnings` names an `op` written on one. Expanding a seeded clade or
clearing the focus holds until the tree is rerooted, and the record applies
again the next time the link is opened.

One record may carry a `mark` and an `op`, which draws the mark over the clade
the op changes: a `bracket` with `op: "collapse"` labels the collapsed triangle.

```json
{
  "mrca": ["Dk/VN/1/2012", "Ck/VN/14/2012"],
  "tips": 6,
  "op": "collapse",
  "mark": "bracket",
  "label": "6 alleles"
}
```

Every mark resolves against the tree as loaded, so collapsing a clade's ancestor
or focusing on part of the tree keeps the mark on the rows that remain on
screen.

React: the `clades` prop on `MSAViewer`, or `model.setClades(list)`. R:
`geom_msa_clade(c("Gs/TW/TNC1/2015", "Ck/TW/a174/2015"), tips = 47)`.

## rows.tree

`rows.tree.order` sets the order each node's children draw in, top to bottom,
and the rows of the alignment follow the tips:

- `branchLength`, the default, puts the child with the shorter branch first.
- `input` keeps the order the tree file gives.
- `ladderize` puts the child with fewer tips first, so the deep clades step down
  toward the bottom, which is ape's `ladderize` as `plot.phylo` draws it.
- `ladderizeReverse` puts the child with more tips first, which is ggtree's
  default.

The row names `rows.sort` lists then rotate the tree towards them, as
[rows and facet](#rows-and-facet) describes. A rotation from the branch menu or
a `rotate` clade reverses one node's children after that. "Undo rotations" in
the tree settings clears them.

`rows.tree.root` reroots the tree before the viewer draws it. `"midpoint"` puts
the root halfway along the longest path between two tips, the usual root for the
unrooted trees FastTree, IQ-TREE and neighbor joining write. An outgroup puts it
halfway along the branch above the tips' most recent common ancestor:

```json
"rows": {
  "tree": {
    "order": "ladderize",
    "root": { "outgroup": ["Dk/VN/1/2012", "Ck/VN/14/2012"] }
  }
}
```

Where that ancestor is the root of the file's tree, the outgroup straddles the
root, and the viewer roots above the common ancestor of the other tips, which is
the same branch of the unrooted tree. A tree whose outgroup resolves to neither
side, or names a tip it does not have, keeps its own root.

A support value labels the branch above its node. When the viewer reroots, the
nodes between the new root and the old one turn over, and each support value
moves with its branch to the node now at the lower end of it. A root with two
children has one branch left once the new root takes one of them, so the viewer
drops it and joins its two branches into one.

"Reroot here" in the branch menu writes the outgroup as the first and last tip
of the node's side of the split in the file's tree, so a second reroot resolves
against the file and the link stays short. Rerooting renumbers the nodes, so it
clears `collapsed`, `rotated` and `showOnly`, and the `collapse`, `focus` and
`rotate` clades seed again on the new tree.

The tree settings menu writes `rows.tree`, and leaves the default `branchLength`
order out of it. A return to the import form keeps `rows.tree.order` and drops
the root, which names tips of the file it leaves.

React: `rows.tree` in the `rows` prop on `MSAViewer`, or
`model.setTreeOrder(order)` and `model.setTreeRoot(root)`. R:
`coord_tree(order = "ladderize", root = "midpoint")`, or `root` as a vector of
outgroup tip names. Python: `tree` in the `rows` trait.

## rowData

A table of fields per row, keyed by row name: a lineage, a host, a collection
date, a kinase group. The [`labels`](#labels), [`rows.color`](#rowscolor) and
[`branches`](#branches) parts color the viewer's marks by one of these fields,
the tree's node-info dialog lists a row's fields, and the tip labels draw the
field `labels.encoding.text` names, else a `genome` field, else the row name.

The model keeps the table as the JSON string `data.treeMetadata`, the field name
that travels in existing links, so a snapshot carries it there:

```json
{
  "type": "MsaView",
  "data": {
    "msa": ">duck\nMKAANSE\n>chicken\nMKA-NSE",
    "treeMetadata": "{\"duck\":{\"clade\":\"2.3.4.4b\"},\"chicken\":{\"clade\":\"2.3.2.1c\"}}"
  }
}
```

[Open this snapshot in the app][live-layers-rowdata].

Everywhere else the table is an object: the `rowData` prop on `MSAViewer`,
`model.setRowData(table)`, `geom_msa_rowdata(df)` in R, and the `row_data` trait
in Python. R takes a data frame whose `label` or `row` column names each row and
whose other columns are the fields, the shape a ggtree
`tibble(label = , trait = )` has.

A field's value can be a string, a number or a boolean. The viewer reads a
number or a boolean as its string, `2015` as `"2015"`, the way it reads a GFF
attribute, and leaves out a null or a nested object.

A real metadata table needs the filehandle. Five thousand rows with eight fields
run to roughly 700 kB, far past the 50 kB inline limit a jbrowse session keeps,
so the snapshot drops the table and `unshareableData` reports the drop. Host the
JSON and set `treeMetadataFilehandle` to its URL, and the viewer fetches the
table at startup:

```json
{
  "type": "MsaView",
  "msaFilehandle": { "uri": "https://example.org/h5.fa" },
  "treeMetadataFilehandle": { "uri": "https://example.org/h5-lineages.json" }
}
```

## features

Features on the rows as JSON, the form a GFF line takes once parsed: `row`,
`start` and `end` in residues of that row, 1-based and inclusive, with an
optional `name`, `description`, `type`, `strand` and `color`. The viewer draws
them in the annotation overlay beside the GFF's, under the same legend, filter
dialog and feature channels.

```json
{
  "type": "MsaView",
  "data": { "msa": ">human\nMKAANSEMKAANSE\n>mouse\nMKA-NSEMKA-NSE" },
  "features": [
    { "row": "human", "start": 2, "end": 7, "name": "SH3", "source": "pfam" },
    { "row": "mouse", "start": 3, "end": 9, "name": "SH2", "source": "smart" }
  ],
  "encoding": { "color": { "field": "source" } }
}
```

[Open this snapshot in the app][live-layers-features].

`name` is the key the legend, the accession palette and the filter dialog group
features by, and an unnamed feature takes `row:start-end`. `color` overrides the
palette and any scale, as a GFF `color=` attribute does. A `strand` of `+` or
`-` draws the span as an arrow whatever its `type`, and a `type` of `exon`,
`CDS` or a UTR draws it as a numbered segment. Every other field, such as
`source` above, is a column the top-level [`encoding`](#encoding) reads the way
it reads a GFF attribute.

A host that computes its spans passes them here, and a file of them loads
through `data.gff` or `gffFilehandle`. React: the `features` prop on
`MSAViewer`, or `model.setFeatures(features)`. R: a data frame given to
`msaview(gff = )` or `geom_msa_domains()`, with a `row` (or `seqname`) column
and every other column a field. Python: the `features` trait, which takes a list
of dicts or a DataFrame.

## The color object

The parts the viewer always draws, `labels`, `rows`, `branches`, `nodes` and the
top-level `encoding`, color their marks through the color object: the `field` it
reads, the `scale` that turns a field value into a color, with its `domain` of
values and the `range` of colors or the `scheme` they map onto, and the `legend`
that guides it. `{"value": "#6a51a3"}` holds one color, which every mark of the
part paints in. The spelling is Vega-Lite's, and jbrowse-components' displays
write the same objects. Row panels, column tracks and alignment marks take it
under their own `encoding.color`.

[![](media/layers-encodings.png)][live-layers-encodings]

The same 46 alleles with three parts over the row table: `labels` and `branches`
over the phenotype field, and `rows.color` over the subclass field through a
`domain` that names one of its two values and `unknown: ""`, so the alleles it
leaves out take no wash. Each field lists its own legend.

```json
{
  "type": "MsaView",
  "data": { "msa": ">duck\nMKAANSE\n>chicken\nMKA-NSE" },
  "labels": {
    "encoding": { "color": { "field": "clade", "scale": { "scheme": "set1" } } }
  },
  "rows": {
    "color": {
      "field": "clade",
      "scale": { "domain": ["2.3.4.4b"], "range": ["#e41a1c"], "unknown": "" }
    }
  }
}
```

| Field                  | Meaning                                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `field`                | the field the color reads                                                                                                                                                 |
| `value`                | one color for every mark, read where `field` is unset                                                                                                                     |
| `name`                 | the legend row a `value` lists under, in its color                                                                                                                        |
| `scale.type`           | `ordinal` (the default), `linear`, `log`, `threshold` or `identity`                                                                                                       |
| `scale.domain`         | an ordinal scale's values in legend order, each taking the `range` color at its index; a threshold scale's cuts; the colors an identity scale's legend lists              |
| `scale.range`          | a list of colors: one per value, a ramp's stops, or one per threshold interval                                                                                            |
| `scale.scheme`         | a palette name for an ordinal scale, a ramp name for the others, read where `range` is unset                                                                              |
| `scale.domainMin`      | a ramp's low end; the field's lowest value when unset                                                                                                                     |
| `scale.domainMax`      | a ramp's high end; the field's highest value when unset                                                                                                                   |
| `scale.domainMid`      | the value a ramp's middle color marks, for a diverging ramp such as `redblue`                                                                                             |
| `scale.domainQuantile` | the nearest-rank quantile an unset end follows, from 0.5 to 1 (default 1, the extremes)                                                                                   |
| `scale.reverse`        | `true` turns the ramp round                                                                                                                                               |
| `scale.names`          | the legend's name for each ordinal or identity `domain` value, each threshold interval, or a ramp's two ends, `domainMin`'s then `domainMax`'s, in order                  |
| `scale.unknown`        | an ordinal scale's color for every value its `domain` leaves out, listed as one `Other` row; `""` leaves them the plain mark, and unset each takes the next palette color |
| `scale.invalid`        | the color of a record with no value, on every scale but identity, listed under `legend.invalid` or `(no value)`                                                           |
| `legend.title`         | the legend's title; records with the same scale and title share one scale                                                                                                 |
| `legend.invalid`       | the legend row for a record with no value, the row `scale.invalid` colors; that record draws grey where `scale.invalid` is unset                                          |

| Color                     | What it sets                                                                                      | Reads a field of                   |
| ------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `labels.encoding.color`   | the color of each tip label in the tree                                                           | `rowData`                          |
| `rows.color`              | a wash over the row, across the tree gutter and the alignment                                     | `rowData`                          |
| `branches.encoding.color` | the color of a tree edge whose tips all share one value                                           | `rowData`                          |
| `nodes.encoding.color`    | the fill of the bubble on each internal node of the tree                                          | the tree, field `support`          |
| `encoding.color`          | the color of each span a feature mark, features panel or features track draws where it names none | the `gff` and a track's `features` |

A `scheme` is one of `hue` (the default, 11.x's `ggplot`, still read), `set1`,
`dark2`, `okabeito` and `tableau10`, Vega's names, with `okabeIto` and 11.x's
`tableau` read as aliases. The scale hands its colors to the field's distinct
values: the values `domain` lists first, in that order, then the rest in natural
order, numbers by value and digit runs by magnitude, so `2` sorts before `10`
and `2.3.2.1a` before `2.3.4.4b`. A value keeps its color as rows are collapsed,
filtered or re-ordered. Past the end of a named palette every value takes an
evenly spaced hue instead, which keeps a forty-clade field readable.

Every value takes a color. A `range` colors the values in order, the ones
`domain` lists first, and a value past the end of `range` takes the palette
color at its place, from `scheme` or else the ggplot palette. `scale.unknown`
paints every value the `domain` leaves out in one color instead, under a scheme
as well as a `range`, and the legend lists those values as one `Other` row; with
no `domain` that is every value. `unknown: ""` leaves them the plain mark and
lists no `Other` row: an uncolored tip label draws in the theme's text color, an
uncolored row takes no wash, and an uncolored span draws grey. A record with no
value, or an empty one, keeps the plain mark too and lists no row, until
`scale.invalid` names its color or `legend.invalid` lists it in grey.

jbrowse-components reads three of these differently. It paints a record with no
value grey under `(no value)` with nothing written, reads `unknown: ""` as that
grey under an `Other` row, and deals a value `domain` leaves out the next
palette color not near one already dealt, where the viewer gives it the palette
color at its place in legend order.

Every scale a part reads carries a legend, titled by `legend.title` or else the
field name, drawn by the overlay on screen and reserved as a column in the SVG
export. Two parts declaring the same members over one field list it once. A
legend lists at most 20 rows, then a `+N more` line counting the rest.

A `{value}` lists no legend until `name` names it. A `{value, name}` lists one
row of its color under `name`, in a section titled by `legend.title`, or else by
the row panel's or column track's own `name`. Records listing under one title
share the section, and two records writing one color and name list it once. A
click on the row hides nothing, since every mark of the record paints in the one
color.

```json
{
  "labels": {
    "encoding": {
      "color": {
        "value": "#e41a1c",
        "name": "reference",
        "legend": { "title": "Rows" }
      }
    }
  }
}
```

A field whose every value is a number still takes ordinal colors, one per
distinct value, until the color names `scale: {"type": "linear"}`. Its legend
carries a note saying so.

### Linear, log and threshold scales

A `linear` or `log` scale reads each value as a number and colors it from a ramp
between `domainMin` and `domainMax`. Its legend is a gradient bar with the two
ends printed under it, or the two `scale.names` gives them. A `log` scale spaces
the ramp by orders of magnitude and reads only the positive values.

```json
{
  "labels": {
    "encoding": {
      "color": {
        "field": "year",
        "scale": {
          "type": "linear",
          "scheme": "viridis",
          "domainMin": 2000,
          "domainMax": 2024
        }
      }
    }
  }
}
```

The ramps are `viridis` (the default), `magma`, `inferno`, `cividis`, `reds`,
`blues`, `redblue` and `purpleorange`, the tables jbrowse-components bakes. A
`range` of two or more colors makes a ramp of its own, evenly spaced. A value
past a pinned end draws in the end color, and the legend prints that end as
`≤2000` or `≥2024`.

An end left unset follows the field's values: the lowest and the highest, or
with `domainQuantile` below 1 the nearest-rank quantile at each end, so `0.99`
sets aside the outermost 1% and one outlier date leaves the rest of the ramp in
use. A scale with an unset end is resolved per field. A scale pinned at both
ends is its declaration, so two rect panels over different fields with the same
pinned scale share one ramp and one gradient legend.

A `threshold` scale cuts the number line at the values `domain` lists, in
ascending order, and colors each interval from `range`, which is one longer than
`domain`. Without a `range` each interval takes an evenly spaced color of its
`scheme`. The legend lists every interval, as `< 50`, `50 – 70`, `70 – 90` and
`≥ 90`, or under the names `scale.names` gives them:

```json
{
  "encoding": {
    "color": {
      "field": "plddt",
      "scale": {
        "type": "threshold",
        "domain": [50, 70, 90],
        "range": ["#ff7d45", "#ffdb13", "#65cbf3", "#0053d6"],
        "names": ["Very low", "Low", "Confident", "Very high"]
      }
    }
  }
}
```

On a continuous or threshold scale a value that is no number, such as `NA`,
draws grey and lists under a grey `not a number` row. A record with no value at
all draws in `scale.invalid` and lists under `legend.invalid`, or `(no value)`
where `legend.invalid` is unset. With `scale.invalid` unset it draws grey where
`legend.invalid` names its row, and the plain mark otherwise. `legend.invalid`
names only that row, so `not a number` keeps its own grey row beside it.

### The identity scale

An `identity` scale reads each value as the CSS color it names: `#e41a1c`,
`steelblue`, or `255,0,0`, which reads as `rgb(255,0,0)`. A producer that has
already chosen its colors writes them into the table and declares the scale. The
legend lists the colors `domain` names, in that order and under the names
`scale.names` gives them, and only those some record holds. With no `domain` the
legend lists nothing.

```json
{
  "encoding": {
    "color": {
      "field": "color",
      "scale": {
        "type": "identity",
        "domain": ["#d7191c", "#2c7bb6"],
        "names": ["pathogenic", "benign"]
      },
      "legend": { "title": "ClinVar" }
    }
  }
}
```

A GFF `color=` attribute colors its own feature through the same rule before any
scale, and the feature table holds it as `color`, so the color above gives a
GFF's own colors a legend. A `range` or a `scheme` on an identity scale is never
read, and `scaleProblems` reports it.

### Scale problems

Some combinations of members contradict each other, and the viewer draws what it
can and reports them: a `domainMax` below its `domainMin`, threshold cuts out of
ascending order, a threshold `range` that is not one longer than its `domain`, a
`domainQuantile` outside 0.5 to 1, `scale.names` of a different length from what
it names, a `scheme` no table holds, a `range` or `scheme` on an identity scale,
`scale.unknown` off an ordinal scale or beside no `domain`, `scale.invalid` on
an identity scale or in a color the scale already paints, and a member of
`scale` or `legend` the viewer does not read. The problem for a retired member,
such as 11.x's `legend.labels`, names its 12.0 spelling. `model.scaleProblems`
lists each one with the `record` that declares it (`labels.encoding.color`,
`rowPanels[2].encoding.color`), the member (`slot`) and a message. The scale's
legend carries the first as a note, and `react-msaview-cli export-svg --spec`
prints every one to stderr as `record.slot: message`. The rules and their
messages are jbrowse-components' `colorProblems`. A bar or point panel's value
scale reports its ends' problems the same way, under `rowPanels[i].encoding.x`,
and a bar track's under `columnTracks[i].encoding.y`.

### Hiding a category

A click on a row of an ordinal or identity scale's legend hides that value, and
a second click shows it again. The overlay strikes a hidden row through, and the
SVG export leaves it out of the legend and the figure.

- A hidden `rowData` value leaves the marks it colors unpainted: a rect draws no
  cell, a bar, point or text panel draws no bar, dot or text for a row its
  `encoding.color` reads the value in, a tip label and a branch draw in the
  default color, and a row takes no wash. The row stays in the tree and the
  alignment; a `rows.filter` drops rows.
- A hidden feature value takes the features carrying it out of the overlay, the
  `features` panels and the `features` tracks, and out of their tooltips.
- A hidden `support` value leaves its node's bubble plain.
- A hidden value of a column track, whose legend's field is the track's `name`,
  leaves the bar, rect cell, character or arc holding it undrawn, and the bar's
  or cell's tooltip empty.

The hides persist as `hiddenCategories`, a list of `{field, value}`, and travel
in the snapshot and the shared URL. A hide applies wherever an ordinal or
identity scale reads its field, in any table, and waits unapplied while none
does. A legend shared by several fields hides the value in each of them.

```json
{ "hiddenCategories": [{ "field": "clade", "value": "2.3.2.1c" }] }
```

The accession key, which colors spans by accession where the top-level
`encoding.color` is unset, hides a feature type through the filter dialog's own
state, `turnedOffFeatures`, so a click in the key and a checkbox in the dialog
are one switch. A ramp or a threshold scale lists no row a click hides.

## labels

The tip labels of the tree. `show: false` hides them, and `align: "right"` sets
them against the alignment, with dotted leaders from the tips; `left`, the
default, sets them against the tree. `encoding.color` paints each label from a
`rowData` field through the color object, or in one `{value}`. `encoding.text`
names the `rowData` field each label draws, so a tree keyed by accession can
print strain names. A row with no value in that field draws its row name, and
with `encoding.text` unset the labels read a `genome` field. The tree area fits
the labels it draws.

```json
{
  "labels": {
    "align": "right",
    "encoding": {
      "color": { "field": "lineage", "scale": { "scheme": "set1" } },
      "text": { "field": "strain" }
    }
  }
}
```

**Tree → Labels** writes `show` and `align`. React: the `labels` prop on
`MSAViewer`, `model.setLabels(labels)`, `model.setLabelsShown(show)` or
`model.setLabelsAlign(align)`. Python: the `labels` trait.

## rows.color

`color` on [`rows`](#rows-and-facet) washes each row across the tree gutter and
the alignment, from a `rowData` field through the color object or in one
`{value}`. A wash draws at 25% opacity so the residues under it stay readable. A
color carrying its own alpha, such as `rgba(228,26,28,0.5)`, draws at that
alpha.

```json
{
  "rows": {
    "color": {
      "field": "subclass",
      "scale": {
        "domain": ["CEPHALOSPORIN"],
        "range": ["#e15759"],
        "unknown": ""
      }
    }
  }
}
```

## branches

The edges of the tree. `show: false` hides them and leaves a labels-only gutter,
and `lengths: false` lays them out as a cladogram, every tip at one depth, in
place of by their branch lengths. `encoding.color` gives an internal node the
field's value when every tip below it shares that value, and that node's edge
and every edge inside the clade draw in the scale's color for it. An edge whose
tips disagree draws in the default color, and a collapsed clade's triangle takes
the color of the value its tips agree on. This is ggtree's `groupClade` followed
by `aes(color = group)`, with the group read from the table. A `{value}` paints
every edge.

```json
{
  "branches": {
    "lengths": false,
    "encoding": { "color": { "field": "clade" } }
  }
}
```

**Tree → Layout** writes `show` and `lengths`: Phylogram, Cladogram and Labels
only. React: the `branches` prop on `MSAViewer`, `model.setBranches(branches)`,
`model.setBranchesShown(show)` or `model.setBranchLengths(lengths)`. Python: the
`branches` trait.

## nodes

The internal nodes of the tree. `show`, true by default, draws the bubble on
each node, and the nodes stay clickable either way. `labels.show`, false by
default, draws the label a Newick file gives each node, where a bootstrap or
posterior support value lands. `encoding.color` fills each bubble from the
node's support value, ggtree's `geom_nodepoint(aes(color = support))`. Its one
field is `support`, the label a Newick file writes after a node's closing paren:
`95` and `80` in `((A,B)95,(C,D)80);`. The parser keeps that label as a string,
so a threshold scale reads bootstrap percentages into bands and an ordinal scale
reads named clades. A node with no label keeps the plain bubble. The tree
overview draws no node points.

```json
{
  "nodes": {
    "labels": { "show": true },
    "encoding": {
      "color": {
        "field": "support",
        "scale": {
          "type": "threshold",
          "domain": [70, 95],
          "range": ["#d7191c", "#fdae61", "#1a9641"]
        }
      }
    }
  }
}
```

React: the `nodes` prop on `MSAViewer`, or `model.setNodes(nodes)`, with
`model.setNodesShown(show)` and `model.setNodeLabelsShown(show)` for the two
toggles. Python: the `nodes` trait. A reset keeps `show` and `labels`.

## overview

The whole tree drawn small above the tree panel, with the focused subtree boxed.
`show: true` draws it, and `height` sets its band's height in px, 120 where
unset. A click on it focuses the subtree under the pointer.

```json
{ "overview": { "show": true, "height": 80 } }
```

**Tree → Tree overview** writes `show`. React: `model.setOverviewShown(show)`.

## encoding

What every feature mark in [`marks`](#marks), every `features` row panel and
every `features` column track reads where it names none of its own. `color`
reads any field of the feature table: `accession`, `name`, `featureType`, any
GFF attribute of column 9, such as `Name` or `gene`, any field of a `features`
record, or a features track's span fields. `text` names the field drawn inside
each span.

[![](media/layers-featurechannels.png)][live-layers-featurechannels]

Ten Src-family kinases with their InterPro Pfam matches, `color` and `text` both
reading the GFF's `description` attribute: `color` colors each span from a
`set1` scale and `text` draws the same value inside it.

```json
{
  "type": "MsaView",
  "data": {
    "msa": ">duck\nMKAANSE\n>chicken\nMKA-NSE",
    "gff": "##gff-version 3\nduck\tncbi\tgene\t1\t5\t.\t+\t.\tName=HA;class=surface\nchicken\tncbi\tgene\t1\t4\t.\t+\t.\tName=NP;class=internal;color=255,0,0"
  },
  "encoding": {
    "color": { "field": "class", "scale": { "scheme": "set1" } },
    "text": { "field": "Name" }
  }
}
```

The `encoding.color` scale replaces the accession palette the overlay colors
spans by, so a span whose value the scale gives no color draws grey, and the
domain legend lists that scale's values under the field's name. A `{value}`
paints every span in one color. A feature carrying a GFF3 `color=` attribute
keeps that color whatever the scale says, and `255,0,0` reads as `rgb(255,0,0)`,
the convention JBrowse and IGV honor. `encoding.text` draws inside its span
wherever the text fits, and it is a data channel, so it draws whether or not the
residue letters do. A mark, a panel or a track naming its own `encoding.color`
or `encoding.text` reads that in place of these.

A features track's spans join the feature table's values under one scale, so the
track and the overlay take one set of colors and one legend.

React: the `encoding` prop on `MSAViewer`, or `model.setEncoding(encoding)`.
Python: the `encoding` trait.

## residues

The residues of the alignment, a part with its channels under `encoding`:

- `encoding.fill` paints each cell.
- `encoding.color` paints each letter.

Each channel is a color object over the residue letter, `{"field", "scale"}`.
`scale` holds `scheme`, a built-in scheme name (`maeditor` where unset), or
`domain` and `range`, a color per residue letter. A `domain` wins over `scheme`.
A view may write both channels, such as cells by one scheme and letters by
another.

The cells show what the `field` of `fill` names, `feature` where it is left out:

- `feature`: while a feature mark draws a feature, the marks take the cells.
  Each cell a feature covers takes that feature's color, and each cell no
  feature covers draws plain. While no mark draws a feature, the cells show the
  `scale`.
- `letter`: every cell shows the `scale`, and the marks draw over it.

The `color` channel reads the letter whatever its `field`. Under either `field`,
the `scale` colors the sequence logo, the reference row and a connected
structure. With `residues.encoding` left out, the part takes the host's default
encoding, `{"fill": {}}` in the library. `"letters": {"show": false}` leaves the
letters out at every zoom; their color stays `encoding.color`, and **Settings →
Show letters** writes it.

```json
{
  "type": "MsaView",
  "data": { "msa": ">human\nMKAANSE\n>mouse\nMKA-NSE" },
  "residues": {
    "encoding": {
      "fill": {
        "scale": {
          "domain": ["K", "R", "D", "E"],
          "range": ["#1f77b4", "#1f77b4", "#d62728", "#d62728"]
        }
      }
    }
  }
}
```

[Open this snapshot in the app][live-layers-residuecolor].

Under a `feature` fill, a [`marks`](#marks) record with no `height` is as tall
as the row, so a loaded GFF fills the cells its spans cover, and every cell no
span covers draws on the plain background, without its residue color or the grey
cell of a `relativeTo` match. An alignment with no annotations, with no feature
any mark draws, or with the overlay off, shows the `scale` in every cell. A span
takes its color from the mark: its GFF `color=`, the mark's own
`encoding.color`, the top-level `encoding.color`, or the accession palette.

A `fill` reading `letter` gives every cell its residue color under the marks,
and a mark with no `height` draws each span as a bar under its row while the
letters are drawn. A mark whose `height` is as tall as the row draws over the
residue colors and the `relativeTo` wash. With `color` written alone the cells
stay plain, the letters take their colors, and the marks draw as they do under a
`letter` fill.

```json
{
  "residues": {
    "encoding": {
      "fill": { "field": "letter", "scale": { "scheme": "clustalx_protein" } },
      "color": { "scale": { "domain": ["C"], "range": ["#ffff00"] } }
    }
  }
}
```

The letters a `domain` lists take the `range` color at their own index, and
every other letter is uncolored, the rule a `domain` and `range` in any color
object follow. An uncolored cell draws on the background, and an uncolored
letter takes the text color. The viewer upper-cases every row before coloring
it, as the built-in schemes expect, so a letter matches in either case. A gap is
uncolored unless the `domain` lists `-` or `.`. The sequence logo and the
reference row take the colors of `fill`, else of `color`.

Three schemes color a residue from its column's statistics, so one letter takes
a different color in each column: `clustalx_protein_dynamic`, `blosum62_dynamic`
and `percent_identity_dynamic`. A `domain` wins over these too.

**Settings → Color** writes the same part. **Domains** sets `fill.field` to
`feature`, a scheme sets the `scale` of `encoding.fill` (of `encoding.color`
while the letters alone are colored) and, while the marks hold the cells, sets
`fill.field` to `letter`, and **Color the letters, not the cells** moves the
scale from `fill` to `color` and back. Each keeps the scale in effect, and an
action that returns the part to its default leaves `residues` out of the
snapshot.

The model's `resolvedResidues` holds each channel in effect, with its `field`.
`cellsFilledBy` names what fills the cells now, `residues`, `marks` or `none`,
and `requestedCellsFilledBy` names what `residues` asks for in the same values,
which `setCellsFilledBy` takes. Under a `fill` reading `feature` with no feature
drawn, `cellsFilledBy` reads `residues` and `requestedCellsFilledBy` reads
`marks`, so a host's "cells filled by marks" toggle reads
`requestedCellsFilledBy`.

A host that composes `MSAModelF` sets the `residues` a view leaving it out draws
with `MSAModelF({ defaults: { residues } })` (`USAGE.md`). A channel on that
host naming no `scheme` takes the scheme the default names, so a view handing
the cells to the marks on a nucleotide host keeps the nucleotide scheme for the
logo and the reference row.

React:
`residues={{ encoding: { fill: { field: 'letter', scale: { scheme: 'clustal' } } } }}`
on `MSAViewer`, `model.setResidues(residues)`, or
`model.setResidueScale({ scheme: 'clustal' })`. `setResidueScale` sets the scale
alone and keeps each channel's `field`, so under a `fill` reading `feature` the
marks keep the cells while one draws a feature; a scheme picked in **Settings →
Color** also hands the cells back, through `setCellsFilledBy("residues")`.
Python:
`residues={"encoding": {"fill": {"field": "letter", "scale": {"scheme": "clustal"}}}}`.

## marks

The feature marks the alignment panel draws over its cells, in drawing order.
Each record is `{mark: "features", filter?, encoding?, height?, position?}` and
draws the spans of the features passing every test of its `filter`, with the
span mark a `features` panel and a `features` track draw: an arrow where a
feature carries a strand, a box otherwise. The cells draw first, then each mark
in list order, then the letters.

Left out, `marks` is one mark over every feature, which is the overlay a view
without the property draws. `[]` draws no feature in the alignment, and the
`features` panels and tracks still draw theirs.

[![](media/layers-marks.png)][live-layers-marks]

Four synthetic reads against a reference, in base colors under `relativeTo`. The
first mark fills the cell of each 5mC call from blue to red by its probability,
over the base colors and the match wash, and the second draws the exon on the
reference as a dark bar under its row. Each read carries a call at every CpG it
reads, and r4 reads a T at the second CpG and carries none there.

```json
{
  "type": "MsaView",
  "data": {
    "msa": ">ref\nTTACGGATCAGTCCGATT--AGCATCGTTACA\n>r1\nTTACGGATCAGTCCGATT--AGCATCGTTACA\n>r2\nTTACGGATTAGTCCGATT--AGCATCGTTACA\n>r3\nTTACGGATCAGTCCGATTGTAGCATCGTTACA\n>r4\nTTACGGATCAGTCTGATT--AGCATCGT-ACA"
  },
  "relativeTo": "ref",
  "residues": {
    "encoding": {
      "fill": { "field": "letter", "scale": { "scheme": "jbrowse_dna" } }
    }
  },
  "features": [
    { "row": "ref", "start": 5, "end": 22, "name": "exon 1", "type": "exon" },
    { "row": "r1", "start": 4, "end": 4, "type": "5mC", "probability": 96 },
    { "row": "r1", "start": 14, "end": 14, "type": "5mC", "probability": 91 },
    { "row": "r1", "start": 24, "end": 24, "type": "5mC", "probability": 9 },
    { "row": "r2", "start": 4, "end": 4, "type": "5mC", "probability": 88 },
    { "row": "r2", "start": 14, "end": 14, "type": "5mC", "probability": 83 },
    { "row": "r2", "start": 24, "end": 24, "type": "5mC", "probability": 14 },
    { "row": "r3", "start": 4, "end": 4, "type": "5mC", "probability": 97 },
    { "row": "r3", "start": 14, "end": 14, "type": "5mC", "probability": 79 },
    { "row": "r3", "start": 26, "end": 26, "type": "5mC", "probability": 6 },
    { "row": "r4", "start": 4, "end": 4, "type": "5mC", "probability": 92 },
    { "row": "r4", "start": 24, "end": 24, "type": "5mC", "probability": 11 }
  ],
  "marks": [
    {
      "mark": "features",
      "filter": [{ "field": "type", "oneOf": ["5mC"] }],
      "height": { "band": 1 },
      "encoding": {
        "color": {
          "field": "probability",
          "scale": {
            "type": "linear",
            "domainMin": 0,
            "domainMax": 100,
            "range": ["#0000ff", "#ff0000"]
          },
          "legend": { "title": "5mC %" }
        }
      }
    },
    {
      "mark": "features",
      "filter": [{ "field": "type", "oneOf": ["exon"] }],
      "height": 3,
      "encoding": { "color": { "value": "#333333" } }
    }
  ]
}
```

| Field      | Meaning                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------- |
| `mark`     | `features`, the mark the alignment panel draws                                                     |
| `filter`   | field predicates over fields of the features, every test passing, as `rows.filter` takes           |
| `encoding` | `{color: {field, scale, legend}, text: {field}}`, or `color: {value}`, as a `features` panel takes |
| `height`   | pixels, or `{band}`, a fraction of the row height above 0 and at most 1                            |
| `position` | `overlap`, the default, or `pile`                                                                  |

A filter reads a field the way the top-level `encoding.color` does: `type`,
`name`, any GFF attribute, or any field of a `features` record. A feature with
no value for the field fails the test, and `range` reads numbers, with `null`
for an open end. A `features` panel takes the same `filter`. A feature passing
two marks draws in each. A feature passing none is not drawn in the alignment
and shows no tooltip there. The filter dialog and a click on a legend row take
features out before any mark reads them.

`encoding.color` reads a field of the feature table through a color object, or
holds one color as `{"value": "#bbbbbb"}`. A mark with no `color` takes the
top-level `encoding.color`, else the accession palette, and a mark with no
`text` takes the top-level `encoding.text`. A feature's own `color` wins over
each. A mark's scale lists a legend while the mark is drawn, and a mark, a panel
and a track declaring the same scale share one legend and one set of colors. A
mark with no `color` lists the domain key for the features it draws.

A span as tall as the row covers its cells, and a letter on it contrasts against
the span's fill, the last such span drawn where several cover the cell. A
shorter span is a bar at the foot of the row, and over residue colors a strip of
the page background parts it from the cells. A height in pixels taller than the
row draws as tall as the row. `{"band": 0.8}` is the `height` Vega-Lite and
jbrowse-components give a rect mark. An explicit `height` draws as written at
every zoom. A mark with no `height` follows [`residues`](#residues): as tall as
the row while the marks hold the cells, a bar while the residues fill them or
only the letters are colored and the letters are drawn, and as tall as the row
once the letters are too small to draw.

A mark's `position` says how its spans share a row. `overlap`, the default,
draws each span over the row at the mark's `height`, the longest first. `pile`
stacks the spans in thin sub-rows at the top of the row, gggenomes'
`position_pile`, each span the height of its lane, and keeps the mark's `height`
for when it draws under `overlap` again. Every mark with `position: "pile"`
packs into one set of lanes per row, so the spans of two piled marks never
overlap. A mark with `position: "overlap"` beside them draws over the row as it
would alone, in `marks` order, so one drawn as tall as the row after a piled
mark covers its sub-rows, and `dataWarnings` names the pair and the rows.
**Sub-row layout** in the annotations menu writes `position: "pile"` on every
mark, writing out `[{"mark": "features", "position": "pile"}]` while `marks` is
unset, and switching it off takes `position` off every mark. A reset keeps the
sub-row layout, as `[{"mark": "features", "position": "pile"}]`, where a mark
piles. **Show annotations** turns every mark on and off.

`model.markProblems` lists `marks` that is no list, a `mark` other than
`features`, a `band` outside 0 to 1, a height of 0 or less, a `position` other
than `overlap` or `pile`, which draws as `overlap`, a filter naming no field or
no test, and a member the mark does not read, each with its `record`
(`marks[1]`), its `slot` and a message. The mark draws with that member left
out, a record of another mark draws nothing, and `react-msaview-cli export-svg`
prints each problem to stderr beside the scale problems.

A member of the `labels`, `branches`, `nodes` or top-level `encoding` part, of
`rows.color`, or of a `rowPanels` or `columnTracks` record or its `encoding`,
that the viewer does not read is listed in `model.dataWarnings` as
`rowPanels[0]: wide is not read here: the viewer reads mark, encoding, width, name`,
and an 11.x member under its 12.0 spelling. A top-level snapshot key no property
of the view reads is listed the same way, as
`colourScheme is no property of the view, so nothing reads it`. A `show`,
`lengths`, `align` or `height` of the `labels`, `branches`, `nodes`, `overview`
or `residues.letters` part written in another type reads as the member's default
and is listed as
`overview: height is "90", and height is a number, so the viewer reads the default`.
The viewer's header shows these, and `react-msaview-cli export-svg` prints them
to stderr.

React: `marks={[{ mark: 'features', height: { band: 1 } }]}` on `MSAViewer`, or
`model.setMarks(marks)`. Python: `marks=[{"mark": "features", "height": 3}]`.

## rowPanels

A panel beside the tree on the row scale, the counterpart of `columnTracks` on
the column scale. Each record names a `mark`. A `rect` reads a field of
`rowData` and fills each row's cell through its color object, and eight rect
panels make the tip-aligned matrix ggtree draws with `gheatmap`. A `features`
panel draws the spans `gff` carries, one row per alignment row, which is
gggenes. A `bar`, `point` or `text` panel draws a number or a string from
`rowData` beside each row, which is ggtree's `geom_facet`.

[![](media/layers-rowpanels.png)][live-layers-rowpanels]

Nine rect panels between the tree and the alignment: the phenotype of each
allele, then the residue it carries at each of eight Ambler positions. The eight
position panels share one `legend.title`, so the matrix carries a single key for
its residue colors.

```json
{
  "type": "MsaView",
  "data": {
    "msa": ">duck\nMKAANSE\n>chicken\nMKA-NSE",
    "treeMetadata": "{\"duck\":{\"HA\":\"H5\",\"NA\":\"N1\"},\"chicken\":{\"HA\":\"H5\",\"NA\":\"N8\"}}"
  },
  "rowPanels": [
    {
      "mark": "rect",
      "encoding": { "color": { "field": "HA", "scale": { "scheme": "set1" } } },
      "width": 12
    },
    {
      "mark": "rect",
      "encoding": { "color": { "field": "NA" } },
      "name": "NA segment"
    }
  ]
}
```

| Field      | Meaning                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------- |
| `mark`     | `rect`, `features`, `bar`, `point` or `text`                                                 |
| `encoding` | a rect's `{color: {field, scale, legend}}`, [the color object](#the-color-object)            |
| `width`    | the column's pixel width: a row height for a rect, 200 for features, 80 for bar, point, text |
| `name`     | the name drawn above the column, defaulting to the field a rect, bar, point or text reads    |

A rect's `color` reads a `rowData` field, and its `legend.title` names the
legend its values list under, defaulting to the field. A rect over a numeric
field reads it through a `linear`, `log` or `threshold` scale the way an
encoding does, so a column of collection years takes a ramp and a gradient
legend.

The panels take their width out of the alignment's, so the alignment scrolls and
fits within what is left. A rect scrolls with the tree and the alignment, and a
row the table gives no value leaves its cell empty.

Each header draws in the band the tree's scale bar and the minimap share, turned
on its side, and it exports with the figure. The band is as tall as the minimap,
so a longer header is clipped to it and the full name is the column's tooltip. A
header that fits the panel's width, such as `n` over a 28px column, writes
across instead. A header draws at the rows' font up to that of a 16px row, since
the band keeps its height at every row height. A panel with an axis, a `bar`, a
`point` or a `features` panel under `coordinates: "sequence"`, draws the axis at
the foot of the band and writes its header across above it.

A panel's scale carries a legend of its own, titled by the field, and every
panel and encoding declaring the same members over one field lists it once.
Eight columns over one set of colors read eight fields, so give them one
`legend.title`. The rect panels then share one scale over every value the eight
fields take, a value two segments carry draws one color in both, and the figure
carries one key for the matrix:

```json
"rowPanels": [
  {
    "mark": "rect",
    "encoding": {
      "color": {
        "field": "PB2",
        "scale": { "scheme": "set1" },
        "legend": { "title": "segment lineage" }
      }
    }
  },
  {
    "mark": "rect",
    "encoding": {
      "color": {
        "field": "PB1",
        "scale": { "scheme": "set1" },
        "legend": { "title": "segment lineage" }
      }
    }
  }
]
```

A `features` panel taking the overlay's colors lists them under the same key the
overlay draws, and with no alignment behind it the panel's own entries are that
key.

React: the `rowPanels` prop on `MSAViewer`, or `model.setRowPanels(list)`. R:
`geom_msa_strip("HA", range = "set1", width = 12, title = "amino acid")` and
`geom_msa_features(fill = "Name", label = "Name", align = "genE")`. Python: the
`row_panels` trait.

### The features panel

A `features` record draws the same spans the alignment's overlay draws, in a
column of its own: an arrow where the GFF gives a gene a strand, a box
otherwise, labeled where the text fits. Features that overlap within a row stack
into lanes, which divide the row's height between them.

[![](media/layers-featurespanel.png)][live-layers-featurespanel]

Twelve bacterial genomes around `trpB`, with no alignment at all: a tree, a GFF
and one `features` panel under `coordinates: "sequence"`. The `align` transform
starts `trpB` at one x down the panel, and `encoding.color` reads the GFF's
`role` attribute while `encoding.text` reads `Name`.

| Field         | Meaning                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------- |
| `coordinates` | `alignment` draws in the alignment's columns; `sequence` in each row's own residue positions      |
| `filter`      | field predicates over fields of the features, every test passing, as a mark's `filter` takes      |
| `encoding`    | `{color: {field, scale, legend}, text: {field}}` over fields of the features, or `color: {value}` |
| `transform`   | `[{type: "align", on: <Name value>}]`, only under `coordinates: "sequence"`                       |
| `position`    | `pile` (the default) stacks overlapping features; `strandpile` splits the row by strand           |

`coordinates: "sequence"` maps every row's features onto one linear scale across
the extent they cover, so a genome with no alignment has an x. With no `msa` the
alignment panel is zero columns wide, and the tree and the panel fill the view.

`{type: "align", on: "genE"}` shifts each row so that the first feature whose
`Name` is `genE` starts at zero, which is gggenes' `make_alignment_dummies`. A
row carrying no such feature keeps its own origin. An `align` under
`coordinates: "alignment"` draws nothing different, since the columns are the
alignment's.

Under `coordinates: "sequence"` the header band draws the panel's axis, with the
`name` above it as the axis title. The ticks count positions from 0 at the start
of each row's sequence, and step in kb or Mb once the step reaches a thousand.
With an `align` transform, 0 is the start of the aligned feature: a tick at
`-2 kb` marks two kilobases before `genE` starts in every row that carries one,
and in a row with no `genE` it marks two kilobases before the row's own start.

`filter` keeps the features passing every test, read as a mark's `filter` reads
them, after the filter dialog and legend-click hides. Under
`coordinates: "sequence"` the x extent and the axis cover the passing features,
and an `align` transform still shifts a row by its named feature where the
filter leaves that feature out. A test that does not read is left out, and a
member that is not a test is named while the tests apply, each in the header's
warnings as `rowPanels[1].filter[0]`. A filter with no test that reads draws
every feature.

`encoding.color` reads any field of the feature table, the same fields the
top-level `encoding.color` reads, or holds one color as `{"value": "#bbbbbb"}`.
A record with no `color` takes the colors the overlay gives the same features,
and `encoding.text` falls back to the top-level `encoding.text` the same way. A
feature's own GFF `color=` wins over either. A `color` scale takes its values
and lists its legend from the features the filter passes, and a record with no
`color` lists the domain key for the accessions those features carry; under a
top-level `encoding.color` it lists that scale's legend over every feature.

[![](media/layers-strandpile.png)][live-layers-strandpile]

The same panel under `position: "strandpile"`, which separates the divergently
transcribed neighbours that read as one more arrow in a row under `pile`.

`position: "strandpile"` is gggenomes' `position_strandpile`. Each strand packs
on its own, and the deepest row on each side sets the grid every row lays out
on, so the line between the strands sits at one height down the panel. A row
using only one side leaves the other empty, and a feature with no strand piles
with the forward ones.

```json
{
  "type": "MsaView",
  "data": {
    "tree": "((genome1:0.1,genome2:0.1):0.2,genome3:0.3);",
    "gff": "##gff-version 3\ngenome1\tncbi\tgene\t1\t500\t.\t+\t.\tName=genD\ngenome1\tncbi\tgene\t600\t1000\t.\t+\t.\tName=genE\ngenome2\tncbi\tgene\t200\t700\t.\t+\t.\tName=genE\ngenome3\tncbi\tgene\t1\t400\t.\t-\t.\tName=genD"
  },
  "rowPanels": [
    {
      "mark": "features",
      "coordinates": "sequence",
      "width": 320,
      "name": "neighborhood",
      "encoding": {
        "color": { "field": "Name", "scale": { "scheme": "set1" } },
        "text": { "field": "Name" }
      },
      "transform": [{ "type": "align", "on": "genE" }]
    }
  ]
}
```

### Bar, point and text panels

A `bar` panel draws one bar per row from the panel's left edge to the value of a
numeric `rowData` field, and a `point` panel draws a dot at that value. The
value runs along the panel's width through `encoding.x.scale`, and the header
band draws that scale's axis with the `name` above it as its title. A `text`
panel prints a `rowData` field in the panel's width at the rows' font, or at the
largest smaller font its widest value fits, down to that of a 16px row. A value
longer than that is cut in the middle, and one with no room for a character
shows an ellipsis.

```json
"rowPanels": [
  {
    "mark": "bar",
    "name": "genome (bp)",
    "encoding": {
      "x": { "field": "genomeSize", "scale": { "domainMin": 0 } },
      "color": { "field": "host", "scale": { "scheme": "dark2" } }
    }
  },
  {
    "mark": "point",
    "encoding": { "x": { "field": "year" }, "size": { "value": 5 } }
  },
  { "mark": "text", "encoding": { "text": { "field": "clade" } } }
]
```

| Field              | Meaning                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `encoding.x`       | a bar or point's `{field, scale}`, the numeric field and its value scale                                         |
| `encoding.x.scale` | `{type, domainMin, domainMax, domainQuantile}`, with `type` `linear` or `log`                                    |
| `encoding.text`    | a text panel's `{field}`                                                                                         |
| `encoding.color`   | a color object over the same field or another, coloring each bar, dot or text                                    |
| `encoding.size`    | a point's `{value}`, its diameter in pixels, 6 by default and at most the row height; a bare number is shorthand |

Each end of the value scale is `domainMin` or `domainMax` where set, and
otherwise follows the field's values, clipped at `domainQuantile` as a color
ramp's ends are. A linear bar scale with an end unset takes 0 into its domain,
so the bars start at 0. A `log` scale reads only the positive values and draws
its bars from its low end. A row whose field is missing or no number draws no
mark, and its tooltip reads `(none)`.

The axis ticks step along 1, 2 and 5 times a power of ten, the ladder the tree's
scale bar uses, and print a thousand or more as `k`, `M` or `G`. A log axis
ticks each power of ten. `encoding.color` resolves through the same declarations
as the rect panels and the parts, so a bar colored by `host` and a rect over
`host` with one scale list one legend. Under `scale: {type: "identity"}` each
bar, dot or text takes the color its field names. A bar or point with no
`encoding.color` draws grey, and a text with none draws in the theme's text
color.

`model.scaleProblems` lists a value scale's contradictions under
`rowPanels[i].encoding.x`: a `domainMax` below its `domainMin`, a log scale's
`domainMin` at or below 0, a `domainQuantile` outside 0.5 to 1, and a `type`
other than `linear` or `log`.

## rows and facet

What the row axis does with the `rowData` fields and the row names:
`rows.filter` keeps the rows that pass every test, `rows.sort` names the rows
that lead and orders the rest by fields, and `facet` stacks them in bands, each
labelled with its field's value. Every panel reads the one row order, so the
tree, the labels, the row panels and the alignment move together. `rows.tree`
sets the tree's order and root, as [rows.tree](#rowstree) describes, and
`rows.color` washes each row, as [rows.color](#rowscolor) describes.

```json
{
  "type": "MsaView",
  "data": {
    "msa": ">duck\nMKAANSE\n>chicken\nMKA-NSE\n>goose\nMKAANSE\n>swan\nMKAGNSE",
    "treeMetadata": "{\"duck\":{\"host\":\"wild\",\"year\":2021},\"chicken\":{\"host\":\"poultry\",\"year\":2015},\"goose\":{\"host\":\"poultry\",\"year\":2022},\"swan\":{\"host\":\"wild\",\"year\":2009}}"
  },
  "rows": {
    "filter": [{ "field": "year", "range": [2010, null] }],
    "sort": [{ "field": "year", "order": "descending" }]
  },
  "facet": { "field": "host", "sort": ["wild"] }
}
```

[Open this snapshot in the app][live-layers-rows].

| Field         | Meaning                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `rows.filter` | field predicates such as `[{field, oneOf: [values]}]` or `[{field, gte}]`, every one passing                                               |
| `rows.sort`   | row names, which lead in the order listed wherever they sit among the keys, and `{field, order}` keys, `order` `ascending` or `descending` |
| `rows.color`  | a color object over a `rowData` field, or `{value}`, washing each row; see [rows.color](#rowscolor)                                        |
| `rows.tree`   | `{order, root}`, the tree's child order and root; see [rows.tree](#rowstree)                                                               |
| `facet`       | `{field, sort}`, where `sort` lists the values whose bands come first; a field name is `{field}`                                           |

A predicate is jbrowse-components' field predicate: a `field` and any of
`equal`, `oneOf`, `lt`, `lte`, `gt`, `gte`, `range` and `valid`, every one
passing. `equal` names one value kept and `oneOf` a list, and written together a
value must pass both; a number member matches the value read as a number, so `1`
matches `"1.0"`, and a text member matches the value's text. A `null` member,
which R writes for an NA, matches nothing. The bounds compare the value as a
number; a `range` is inclusive, and `null` leaves an end open. A row with no
value for the field fails every test but `valid: false`, which keeps exactly
those rows, and `valid: true` keeps the rest. A filter that does not read, such
as `{field: "year", gte: "2010"}`, is left out and the header names it; a member
that is not a test beside one that is, such as `label`, is named and the tests
apply. An `equal` beside `oneOf` applies both and is named too: where `oneOf`
lists the `equal` value the pair keeps what `equal` alone keeps, and where it
does not the pair keeps nothing. A filter keeping no row is not applied, and the
header warns that it keeps none.

`rows.sort` holds two kinds of entry, told apart by type. A string names a row,
and the named rows lead in the order listed, as jbrowse-components' `rows.sort`
and Vega-Lite's explicit sort order put them. An object `{field, order}` is a
sort key over a `rowData` field, and the keys order the rows the list does not
name. A row name's place among the keys means nothing, since the named rows
always lead: `["swan", {"field": "year"}]` and `[{"field": "year"}, "swan"]`
both put swan first and the rest by year. Only the order of the names among
themselves, and of the keys among themselves, is read. A name that is no row of
the alignment is skipped, and the header names it.

A key compares values in the natural order a scale's `domain` uses: numbers by
value, and digit runs by magnitude, so `2.3.2.1a` sorts before `2.3.4.4b`. Each
further key orders the rows the keys before it leave tied, and rows tied on
every key keep the file's order. Rows with no value sort last in either order.

A facet stacks the bands the values `sort` lists first, then the other values in
natural order, and the rows with no value last, under no label. Each band keeps
the order `rows.sort` gives its rows, so a named row leads its band. A band's
label draws in the gutter the `bracket` clade mark uses, beside a bar over the
band's rows, and exports with the figure the same way. `"facet": "host"` is
shorthand for `{"field": "host"}`, and the snapshot stores the object.

With a tree, the tree sets the row order:

- `rows.filter` prunes the tree to the tips it keeps, as "Show only this clade"
  narrows it. An internal node whose tips all fail drops with them. The `clades`
  marks resolve against the whole tree, so a band keeps the rows of its clade
  that remain.
- The row names in `rows.sort` rotate the tree towards them: at each node, the
  child holding the earliest-named row comes first, and the children holding
  none keep the `rows.tree.order` order after them. jbrowse-components rotates a
  supplied tree towards its `rows.sort` the same way. A named row leads the
  whole list only where the tree's clades allow it.
- The field keys in `rows.sort` are not applied, and the header warns that the
  tree sets the order. This holds with `branches.show` off, since collapses, the
  focus and the `clades` marks and ops all follow the tree.
- `facet` labels each band whose rows are one clade of the pruned tree: the most
  recent common ancestor of the band's tips has no other tips under it. A band
  that is not a clade draws no label, and the header warns, naming it. The rows
  stay in the tree's order.

A link carries `rows` and `facet` as written: row names, field names and values.
Rerooting the tree keeps them, and a new `rowData` table reapplies them.

React: the `rows` and `facet` props on `MSAViewer`, or `model.setRows(rows)` and
`model.setFacet(facet)`. `setRows` replaces all of `rows`, so
`model.setRowSort(sort)` sets `rows.sort` alone and keeps `filter`, `color` and
`tree`, as `setTreeOrder` and `setTreeRoot` keep the members beside `rows.tree`.
Python: the `rows` and `facet` traits, of the same shape.

## residueMappings

A residue mapping records which residue of which structure each residue of a row
corresponds to. Unlike the layers above, `residueMappings` draws nothing; the
model reads it to answer lookups. The host has to supply it, because matching a
row to a structure by sequence equality fails for a construct with an expression
tag, a truncation, an engineered residue, or a row that is a subsequence of the
entry. The highlight then lands on a real residue, just the wrong one. A
producer such as SIFTS, an AlphaFold model or a curator computes the
correspondence.

```json
"residueMappings": [
  {
    "row": "HBA_HUMAN/1-142",
    "accession": "P69905",
    "structure": {
      "id": "1A3N",
      "kind": "experimental",
      "asymId": "A",
      "url": "https://files.rcsb.org/download/1A3N.cif"
    },
    "segments": [
      { "rowStart": 1, "rowEnd": 141, "structStart": 2, "structEnd": 142 }
    ],
    "unobserved": [[60, 62]],
    "rowLength": 142,
    "generated": { "by": "sifts", "date": "2026-09-10" }
  }
]
```

| Field        | Meaning                                                                  |
| ------------ | ------------------------------------------------------------------------ |
| `row`        | The alignment row this maps                                              |
| `accession`  | The sequence database entry the mapping went through, for provenance     |
| `structure`  | `id`, plus optional `kind`, `asymId` (the chain), `asymIdKind` and `url` |
| `segments`   | Contiguous runs where the two sides line up 1:1                          |
| `unobserved` | Structure positions declared but not resolved, as `[start, end]`         |
| `rowLength`  | Ungapped length of the row it was computed against; always set it        |
| `generated`  | Who computed it, when, and from what                                     |

`asymIdKind` says which id `asymId` is, `label` for the file's `label_asym_id`
or `auth` for the author's `auth_asym_id`. With none set a reader tries the
label id and then the author id, which is wrong for an entry where the two
collide, such as 7K00's author chain `X`, which is label `AB`. A mapping that
names no chain applies to every chain.

Positions are 1-based and inclusive on both sides, as everywhere else in this
document. Structure positions are `label_seq_id`, the index into the entity's
SEQRES. Author numbering carries insertion codes, which break integer
arithmetic, so the layer does not use it.

A mapping is a few contiguous runs, and the segments define what is unmapped, so
the layer needs no status field that could contradict them. A position is in one
of three states:

- covered by a segment and not in `unobserved`: mapped and observed
- covered and listed in `unobserved`: mapped, not observed
- anything else: unmapped

The middle state separates "the crystallographer could not see this residue"
from "this protein has no such residue".

Two model methods read it:

```ts
model.structureResidue(rowName, seqPos, structureId?) // -> {structure, position, observed} | undefined
model.rowResidue(structureId, position, asymId?) // -> {rowName, seqPos} | undefined
```

Both return `undefined` when no mapping covers the position, **and also when
more than one does**. A row commonly maps onto several structures, such as an
experimental entry and a couple of predicted models, and a homodimer maps two
rows onto two chains of one id. Returning the first mapping found would place
the answer on a wrong residue with no error. Name one structure or chain with
the optional argument, or read `mappedStructures` to see what is available.

### Staleness

A host can load a saved mapping against a re-aligned, revised or different
sequence, and every lookup would then return a wrong residue with no error.
Before answering, the viewer checks each mapping and stops using it when any of
these holds:

- The row it names is not in the alignment.
- `rowLength` is declared and does not match the row's ungapped length. No other
  check catches a same-length substitution, so a producer should always set it.
- A segment covers residues past the end of the row, which shows the same
  mismatch when `rowLength` is missing.

When a segment is malformed, its two sides differing in length so it cannot be a
1:1 run, the viewer drops only that segment and keeps using the rest of the
mapping.

`model.residueMappingProblems` lists each mapping or segment the viewer dropped,
with a `scope` (`mapping` or `segment`) and a reason, so a host can tell "there
is no structure for this row" from "this data no longer matches what is loaded".
`model.usableResidueMappings` holds the mappings that passed.

`packages/examples/src/examples/kinaseStructure.json` is a real mapping,
generated by `scripts/examples-gen/contacts.mjs` from SIFTS: the SRC_HUMAN row
against chain A of 2SRC, one segment putting row residue 86 at structure residue
2, one unobserved range, and `rowLength: 536`. The
[spike_structure tutorial](https://gmod.org/JBrowseMSA/tutorials/spike_structure)
builds another from scratch, against a construct whose numbering is offset by 19
and whose furin loop has no coordinates at all.

`seqPos` is 1-based, like the rest of this document, and composes directly with
`applyHighlight`. The column helpers on the model (`seqPosToVisibleCol`) take
0-based positions, so a structure hover reaches a column as
`model.seqPosToVisibleCol(rowName, seqPos - 1)`.

### Generating a mapping

`react-msaview-cli residue-mappings` writes this layer from SIFTS for a PDB
chain, or from AlphaFold DB for a predicted model. It checks each row against
its UniProt sequence first, maps a `/start-end` row as that fragment, and sets
`rowLength`, `unobserved` and `generated`. The
[CLI page](https://gmod.org/JBrowseMSA/cli#residue-mappings) lists its options.

```bash
react-msaview-cli residue-mappings --msa spike.afa --row SARS-CoV-2 \
  --accession P0DTC2 --pdb 6VXX --chain A -o mappings.json
```

## Upgrading from 11

12.0 renames the members below. The model reads each 11.x spelling into the 12.0
one as it loads a snapshot, a link or a saved session, and as a setter or an
`MSAViewer` prop hands it a list, so an 11.x link opens and draws as before and
its next snapshot writes the new spelling. A record that writes both spellings
is read in the 12.0 one, and `scaleProblems`, `markProblems` or `dataWarnings`
name the 11.x member it also carries.

The viewer adds no notice for a member it lifts, so a saved 11.x session opens
as it did. The model's `liftedSpellings` lists each 11.x top-level member the
loaded snapshot wrote and the 12.0 spelling it was read as, such as
`{"from": "treeOrder", "to": "rows.tree.order"}` or
`{"from": "encodings[0]", "to": "labels.encoding.color"}`, for a host that tells
its users. A member written beside its 12.0 spelling is left out of it, since
`dataWarnings` names that one. The list covers top-level members, and a record's
11.x member, such as a row panel's `kind`, lifts with no entry.

An `MSAViewer` prop, a `<jbrowse-msa>` property, a
`react-msaview-cli export-svg --props` key or a Python keyword argument in its
11.x name (`residueColor`, `encodings`, `rowTransform`, `treeOrder`, `treeRoot`,
and `residue_color`, `row_transform`, `tree_order` and `tree_root` in Python)
reaches the snapshot as written and lifts the same way, and Python warns with a
`DeprecationWarning`. A later change to such a prop, or an assignment to the
retired Python name, reaches the part it lifts into as a change to that part's
12.0 prop does, merged with the 12.0 prop where both are set. Each part setter
(`setLabels`, `setRows`, `setBranches`, `setNodes`, `setEncoding`) lifts the
11.x members of the color objects it holds, as the record setters do.

| 11.x                                            | 12.0                                                                          | Where                                                                                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `legend.labels`                                 | `scale.names`                                                                 | every color object: the parts, and each `encoding` channel of `rowPanels`, `columnTracks` and `marks`                |
| `legend.missingLabel`                           | `legend.invalid`                                                              | every color object; on a linear, log or threshold scale it names only the row of records with no value, see below    |
| `kind`                                          | `mark`                                                                        | each record of `rowPanels`, `columnTracks` and `marks`                                                               |
| `x: "column"`                                   | `coordinates: "alignment"`                                                    | a `features` record of `rowPanels`                                                                                   |
| `x: "position"`                                 | `coordinates: "sequence"`                                                     | a `features` record of `rowPanels`                                                                                   |
| `subFeatureRows: true`                          | `marks[].position: "pile"`                                                    | each record of `marks`, or `[{mark: "features", position: "pile"}]` where `marks` is unset                           |
| `position: "identity"`                          | `position: "pile"`                                                            | a `features` record of `rowPanels` and `columnTracks`                                                                |
| `encodings: [{channel: "tipLabel", ...}]`       | `labels.encoding.color`                                                       | the snapshot's top level; the entry's `field`, `scale` and `legend` make the color object                            |
| `encodings: [{channel: "rowLabel", field}]`     | `labels.encoding.text: {field}`                                               | the snapshot's top level                                                                                             |
| `encodings: [{channel: "rowTint", ...}]`        | `rows.color`                                                                  | the snapshot's top level, beside the `rows` the 11.x `rowTransform` lifts into                                       |
| `encodings: [{channel: "branch", ...}]`         | `branches.encoding.color`                                                     | the snapshot's top level                                                                                             |
| `encodings: [{channel: "nodePoint", ...}]`      | `nodes.encoding.color`                                                        | the snapshot's top level                                                                                             |
| `encodings: [{channel: "featureFill", ...}]`    | `encoding.color`                                                              | the snapshot's top level, which every feature mark, features panel and features track reads where it names none      |
| `encodings: [{channel: "featureLabel", field}]` | `encoding.text: {field}`                                                      | the snapshot's top level                                                                                             |
| `drawNodeBubbles`                               | `nodes.show`                                                                  | the snapshot's top level                                                                                             |
| `drawNodeLabels`                                | `nodes.labels.show`                                                           | the snapshot's top level                                                                                             |
| `drawLabels`                                    | `labels.show`                                                                 | the snapshot's top level                                                                                             |
| `labelsAlignRight: true`, `false`               | `labels.align: "right"`, `"left"`                                             | the snapshot's top level, where the side is not the host's default                                                   |
| `drawTree`                                      | `branches.show`                                                               | the snapshot's top level, the `MSAViewer` prop and the Python `draw_tree` keyword argument                           |
| `showBranchLen`                                 | `branches.lengths`                                                            | the snapshot's top level, the `MSAViewer` prop and the Python `show_branch_len` keyword argument                     |
| `showTreeOverview`                              | `overview.show`                                                               | the snapshot's top level                                                                                             |
| `overviewHeight`                                | `overview.height`                                                             | the snapshot's top level                                                                                             |
| `drawMsaLetters: false`                         | `residues.letters.show: false`                                                | the snapshot's top level                                                                                             |
| `encoding.fill`                                 | `encoding.color`                                                              | each `rowPanels` rect and features record, `columnTracks` features record and `marks` record                         |
| `header`                                        | `name`                                                                        | each record of `rowPanels`, the name a column track already takes                                                    |
| `color`                                         | `encoding.color: {value}`                                                     | each record of `columnTracks`, left out beside a written `encoding.color`; the URL shorthand still takes it          |
| `turnedOffTracks: {id: true}`                   | `tracks: {id: {show: false}}`                                                 | the snapshot's top level; `id: false` reads as `show: true`                                                          |
| `trackHeights: {bar: px}`                       | `tracks: {conservation: {height: px}, "property-conservation": {height: px}}` | the snapshot's top level; one divider resized both in 11.x, and each has its own in 12.0                             |
| `trackHeights: {logo: px}`                      | `tracks: {"sequence-logo": {height: px}}`                                     | the snapshot's top level                                                                                             |
| `trackHeights: {arc: px}`                       | `tracks: {"base-pairs": {height: px}}`                                        | the snapshot's top level                                                                                             |
| `trackHeights: {"own:id": px}`                  | `tracks: {id: {height: px}}`                                                  | the snapshot's top level, one entry per track with any `show` beside it                                              |
| `data`                                          | `values`                                                                      | a `text` record of `columnTracks`, a string of one character per column                                              |
| `size: px`                                      | `encoding.size: {value: px}`                                                  | a `point` record of `rowPanels`; a bare `encoding.size` number reads as `{value}`                                    |
| `kind: "arc"`                                   | `mark: "link"`                                                                | each record of `columnTracks`                                                                                        |
| `kind: "strip"`                                 | `mark: "rect"`                                                                | each record of `rowPanels` and `columnTracks`                                                                        |
| `mark: "highlight"`                             | `mark: "band"`                                                                | each record of `clades`, the spelling `highlights` already takes                                                     |
| `mark: "collapse"`                              | `op: "collapse"`                                                              | each record of `clades`                                                                                              |
| `mark: "focus"`                                 | `op: "focus"`                                                                 | each record of `clades`                                                                                              |
| `mark: "rotate"`                                | `op: "rotate"`                                                                | each record of `clades`                                                                                              |
| `rowTransform.filter`                           | `rows.filter`                                                                 | the snapshot's top level                                                                                             |
| `rowTransform.sort`                             | `rows.sort`                                                                   | the snapshot's top level; each 11.x `{field, order}` entry reads as a field key                                      |
| `rowTransform.facet`                            | `facet`                                                                       | the snapshot's top level                                                                                             |
| `treeOrder`                                     | `rows.tree.order`                                                             | the snapshot's top level                                                                                             |
| `treeRoot`                                      | `rows.tree.root`                                                              | the snapshot's top level                                                                                             |
| `residueColor: {field: "residue", scale}`       | `residues.encoding.fill: {field: "letter", scale}`                            | the snapshot's top level                                                                                             |
| `residueColor: {field: "feature", scale}`       | `residues.encoding.fill: {scale}`                                             | the snapshot's top level; a `residueColor` naming no `field` reads the host's 11.x default, `feature` in the library |
| `residueColor: {channel: "color", scale}`       | `residues.encoding.color: {scale}`                                            | the snapshot's top level, with either `field`                                                                        |
| `bgColor: false`                                | `residues.encoding.color`                                                     | the snapshot's top level, a link older than `residueColor`                                                           |
| `domainFill: false`                             | `residues.encoding.fill: {field: "letter"}`                                   | the snapshot's top level, a link older than `residueColor`                                                           |
| `colorSchemeName`                               | `scale.scheme` of the residue channel                                         | the snapshot's top level, a link older than `residueColor`                                                           |
| `customColorScheme: {letter: color}`            | `scale.domain` and `scale.range` of the residue channel                       | the snapshot's top level, a link older than `residueColor`                                                           |
| `scheme: "ggplot"`                              | `scheme: "hue"`                                                               | every categorical color object; `"ggplot"` still reads                                                               |
| `scheme: "tableau"`                             | `scheme: "tableau10"`                                                         | every categorical color object; `"tableau"` and `"okabeIto"` still read                                              |

An 11.x `legend.missingLabel` on a linear, log or threshold scale named one grey
row holding both the values that are no number and the records with no value.
12.0 draws both grey as 11.x did and lists two grey rows: `not a number` for the
values that are no number, and the `legend.invalid` name for the records with no
value. Where every grey record holds a value that is no number, the one row
reads `not a number` in place of the 11.x name.

A `residueColor` member left out reads as the host's 11.x default did: in the
library, `channel: "fill"` and `field: "feature"`, and on a host whose
`defaults.residues` writes a `letter` fill, `field: "residue"`, so a link saved
on that host opens as it drew there. A lifted `field` a channel reads by default
(`feature` on `fill`, `letter` on `color`) and a lifted scale naming only the
scheme a channel takes by default are left out, and a `residues` equal to the
default is not written. A `residueColor` member wins over the older key holding
it, such as `scale.scheme` over `colorSchemeName`. A snapshot writing `residues`
beside `residueColor` or an older key reads `residues`, and `dataWarnings` names
each 11.x key.

`subFeatureRows: false` lifts to nothing, as does a tree, label, overview or
letters setting at the 12.0 part's default, such as `drawLabels: true`. A mark
that writes its own `position` beside `subFeatureRows: true` keeps it, and
`dataWarnings` names `subFeatureRows`. A snapshot writing `tracks` beside
`turnedOffTracks` or `trackHeights` reads `tracks`, and `dataWarnings` names the
11.x key; a `trackHeights` key other than `bar`, `logo`, `arc` or `own:<id>` is
named too. `rowTransform.filter`, `rowTransform.sort`, `treeOrder` and
`treeRoot` lift into a written `rows` wherever it leaves their member out, one
writing `facet` beside `rowTransform.facet` reads `facet`, and `dataWarnings`
names each 11.x member whose 12.0 member is written. A `rows`, `rowTransform`
member or `marks` of a shape the viewer does not read, such as
`rowTransform: {sort: "a"}`, loads with a notice and is left unapplied, as 11.3
loaded it. A clade writing `op` beside an 11.x `mark: "collapse"`, `"focus"` or
`"rotate"` applies `op`, and `dataWarnings` names the mark. An 11.x `encodings`
list repeating a channel is read in its first entry, and `dataWarnings` names
the repeat, as
`encodings[3] repeats rowTint, and the viewer reads encodings[1]`. An entry
whose 12.0 member the snapshot already writes, such as a `tipLabel` entry beside
`labels.encoding.color`, leaves the written member in place, and `dataWarnings`
names the entry; `drawNodeBubbles` beside `nodes.show` and `drawNodeLabels`
beside `nodes.labels.show` are read the same way. A member of `scale` or
`legend` the viewer does not read, such as a stray one an 11.x link carried, is
now a scale problem, so it shows as a note in the legend on screen and in an
exported figure.

Five changes draw an 11.x snapshot differently, and no lift covers them:

- An ordinal value that `domain` and `range` leave out takes the palette color
  at its place in legend order; 11.x left it the plain mark. Write
  `scale.unknown: ""` for the plain mark. A snapshot carries no version, so a
  lift could not tell an 11.x `{domain, range}` from a 12.0 one asking for the
  palette.
- An empty value is always no value: it draws the plain mark, or
  `scale.invalid`, and lists under the no-value row. 11.x colored it as a value
  of its own.
- A predicate writing `equal` beside `oneOf` keeps a value passing both, and
  `dataWarnings` or `markProblems` name the pair. 11.x kept a value passing
  either.
- A features track that names no color reads the top-level `encoding.color`, as
  every feature mark does, and shares its legend. In 11.x it drew its own grey.
- `legend.labels` on a linear or log scale lifts into `scale.names`, which names
  the ramp's two ends under its gradient bar. 11.x read it on an ordinal,
  identity or threshold scale alone, and listed it as a scale problem on a ramp.

Two changes add notices to an 11.x snapshot and draw nothing differently: an
`encodings` entry for `rowLabel` or `featureLabel` that carries a `scale` or a
`legend` lifts into `labels.encoding.text` or `encoding.text`, which read
`field` alone, so `dataWarnings` names each member; and a `tracks` key that is
neither a built-in track's id nor a `columnTracks` id, such as an 11.x `own:`
key written into 12.0 `tracks`, is named once the alignment loads.

The model's own API changed with the members, and nothing reads the 11.x names:

| 11.x                                                                                    | 12.0                                                                                                                                                                      |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `model.setSubFeatureRows(true)`                                                         | `model.setMarks([{ mark: "features", position: "pile" }])`                                                                                                                |
| `model.subFeatureRows`                                                                  | `model.alignmentMarks[i].position`                                                                                                                                        |
| `model.encodings`, `model.setEncodings(encodings)`                                      | `model.labels`, `model.rows.color`, `model.branches`, `model.nodes` and `model.encoding`, set through `setLabels`, `setRows`, `setBranches`, `setNodes` and `setEncoding` |
| `model.drawNodeBubbles`, `model.setDrawNodeBubbles(on)`                                 | `model.nodesShown`, `model.setNodesShown(on)`, writing `nodes.show`                                                                                                       |
| `model.drawNodeLabels`, `model.setDrawNodeLabels(on)`                                   | `model.nodeLabelsShown`, `model.setNodeLabelsShown(on)`, writing `nodes.labels.show`                                                                                      |
| `model.drawLabels`, `model.setDrawLabels(on)`                                           | `model.labelsShown`, `model.setLabelsShown(on)`, writing `labels.show`                                                                                                    |
| `model.labelsAlignRight`, `model.setLabelsAlignRight(on)`                               | `model.labelsAlign`, `model.setLabelsAlign("left" \| "right")`, writing `labels.align`                                                                                    |
| `MSAModelF({defaults: {labelsAlignRight}})`                                             | `defaults.labels: {align}`                                                                                                                                                |
| `model.drawTree`, `model.setDrawTree(on)`                                               | `model.branchesShown`, `model.setBranchesShown(on)`, writing `branches.show`                                                                                              |
| `model.showBranchLen`, `model.setShowBranchLen(on)`, `model.showBranchLenEffective`     | `model.branchLengths`, `model.setBranchLengths(on)`, writing `branches.lengths`, and `model.branchLengthsEffective`                                                       |
| `MSAViewer` props `drawTree`, `showBranchLen`                                           | `branches: {show, lengths}`; the 11.x props lift                                                                                                                          |
| `model.showTreeOverview`, `model.setShowTreeOverview(on)`                               | `model.overviewShown`, `model.setOverviewShown(on)`, writing `overview.show`; `model.overviewHeight` reads `overview.height`                                              |
| `model.drawMsaLetters`, `model.setDrawMsaLetters(on)`                                   | `model.lettersShown`, `model.setLettersShown(on)`, writing `residues.letters.show`                                                                                        |
| Python traits `draw_tree`, `show_branch_len`                                            | `branches={"show": ..., "lengths": ...}`; the 11.x keyword arguments lift                                                                                                 |
| `model.tipLabelColors`                                                                  | `model.labelColors`                                                                                                                                                       |
| `model.rowTints`                                                                        | `model.rowColors`                                                                                                                                                         |
| `model.nodePointColors`                                                                 | `model.nodeColors`                                                                                                                                                        |
| `model.rowLabelField`, `model.rowLabelOf(name)`                                         | `model.labelField`, `model.labelOf(name)`                                                                                                                                 |
| `model.resolvedEncodings`, `model.encodingFor(channel)`, `model.colorEncodings`         | `model.labelColorScale`, `model.rowColorScale`, `model.branchColorScale` and `model.nodeColorScale`                                                                       |
| `model.featureFillEncoding`                                                             | `model.featureColorScale`                                                                                                                                                 |
| `Encoding`, `ColorEncoding`, `LabelEncoding`, `ColorEncodingChannel`, `EncodingChannel` | `Labels`, `Branches`, `Nodes`, `NodeLabels`, `PartColor`, and `FeatureEncodingSpec` for `encoding`                                                                        |
| `ResolvedEncoding`                                                                      | `ResolvedPartColor`, with no `channel`                                                                                                                                    |
| `scaleProblems` record `encodings[i]`                                                   | the part's path, such as `labels.encoding.color` or `rows.color`                                                                                                          |
| `markProblems` rule `mark-kind`, slot `kind`                                            | rule `mark-type`, slot `mark`                                                                                                                                             |
| `scaleProblems` rule `labels-domain`                                                    | rule `names-domain`, slot `scale.names`                                                                                                                                   |
| `scaleProblems` rule `names-twice`                                                      | rule `unread-member`, slot `legend.labels`                                                                                                                                |
| `ColorLegend.labels`                                                                    | `ColorScale.names`                                                                                                                                                        |
| `ResolvedRowPanel.kind`                                                                 | `ResolvedRowPanel.mark`                                                                                                                                                   |
| `RowPanelSpec.header`                                                                   | `RowPanelSpec.name`; the resolved panel keeps `header` for the text its band draws                                                                                        |
| `RowFeaturesSpec.x`, `ResolvedFeaturePanel.x`                                           | `.coordinates`, `"alignment"` or `"sequence"`                                                                                                                             |
| `ColumnTrackSpec.color`                                                                 | `encoding.color.value`; `ColumnTrackShorthand.color` stays                                                                                                                |
| `ColumnTrackSpec.data`                                                                  | `ColumnTrackSpec.values`, a string on a text track                                                                                                                        |
| `RowPointSpec.size`                                                                     | `RowPointSpec.encoding.size.value`                                                                                                                                        |
| `model.turnedOffTracks.get(id)`                                                         | `model.tracks.get(id)?.show`, `false` where 11.x held `true`                                                                                                              |
| `model.trackHeights.get(key)`                                                           | `model.tracks.get(id)?.height`, keyed by track id                                                                                                                         |
| `model.setTrackHeight(heightKey, px)`, `BasicTrackModel.heightKey`                      | `model.setTrackHeight(id, px)`, `BasicTrackModel.resizable`                                                                                                               |
| `model.trackHeight(kind, heightKey)`                                                    | `model.trackHeight(kind, id)`                                                                                                                                             |
| `TreeModelF(defaults)`                                                                  | `TreeModelF()`; the label side is `MSAModelF({defaults: {labels: {align}}})`                                                                                              |
| `model.tracks`, every track                                                             | `model.allTracks`                                                                                                                                                         |
| `model.turnedOnTracks`                                                                  | `model.shownTracks`                                                                                                                                                       |
| `model.seedCladeMarks()`                                                                | `model.seedCladeOps()`                                                                                                                                                    |
| `RowStripSpec`                                                                          | `RowRectSpec`                                                                                                                                                             |
| `TrackKind` `"arc"` and `"strip"`                                                       | `"link"` and `"rect"`                                                                                                                                                     |
| `CladeMark` `"collapse"`, `"focus"`, `"rotate"`                                         | `CladeOp`, read from `Clade.op` and `ResolvedClade.op`                                                                                                                    |
| `CladeMark` `"highlight"`                                                               | `"band"`                                                                                                                                                                  |
| `MSAModelF({defaults: {turnedOffTracks}})`                                              | `defaults.tracks: {id: {show}}`                                                                                                                                           |
| `model.rowTransform`                                                                    | `model.rows` and `model.facet`                                                                                                                                            |
| `model.setRowTransform(transform)`                                                      | `model.setRows(rows)` and `model.setFacet(facet)`                                                                                                                         |
| `model.rowTransformWarnings`                                                            | `model.rowsWarnings`                                                                                                                                                      |
| `model.treeOrder`, `model.treeRoot`                                                     | getters reading `model.rows.tree`; `setTreeOrder` and `setTreeRoot` write it                                                                                              |
| `model.rows`, each row as `[name, sequence]`                                            | `model.rowSequences`                                                                                                                                                      |
| `RowTransform`                                                                          | `Rows`, with `FacetSpec` for `facet`                                                                                                                                      |
| `RowSort`, a `{field, order}` key                                                       | `RowSortKey`; `RowSort` is a row name or a `RowSortKey`                                                                                                                   |
| `MSAViewer` props `rowTransform`, `treeOrder`, `treeRoot`                               | props `rows` and `facet`                                                                                                                                                  |
| Python traits `row_transform`, `tree_order`, `tree_root`                                | traits `rows` and `facet`                                                                                                                                                 |
| `MSAViewer` prop `encodings`                                                            | props `labels`, `branches`, `nodes` and `encoding`, and `color` in `rows`                                                                                                 |
| Python trait `encodings`                                                                | traits `labels`, `branches`, `nodes` and `encoding`, and `color` in `rows`                                                                                                |
| `model.residueColor`, `model.setResidueColor(color)`                                    | `model.residues`, `model.setResidues(residues)`, and `model.setResidueScale(scale)` for the scale of the cells' channel                                                   |
| `model.resolvedResidueColor`                                                            | `model.resolvedResidues`, `{fill, color}` with each channel `{field, scheme, letters, dynamic}`                                                                           |
| `model.dynamicColorSchemeName`                                                          | `model.resolvedResidues.fill.dynamic`, and `.color.dynamic`                                                                                                               |
| `model.cellFill`, `"residue"`, `"domain"` or `"none"`                                   | `model.cellsFilledBy`, `"residues"`, `"marks"` or `"none"`                                                                                                                |
| `model.setCellFill(mode)`                                                               | `model.setCellsFilledBy(by)`                                                                                                                                              |
| `ResidueColor`, `ResidueColorDefault`                                                   | `Residues`, `ResidueChannel` and `CellsFilledBy`                                                                                                                          |
| `MSAModelF({defaults: {residueColor}})`, member by member                               | `defaults.residues`, the whole part a view leaving it out draws                                                                                                           |
| `MSAViewer` prop and `<jbrowse-msa>` property `residueColor`                            | `residues`                                                                                                                                                                |
| Python trait `residue_color`                                                            | trait `residues`                                                                                                                                                          |

<!-- live-demo links (generated by genGuideLinks.mjs) -->

[live-layers-shorthand]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22msa%22%3A%22data%2Fp53%2Fp53-vertebrates.afa%22%2C%22tree%22%3A%22data%2Fp53%2Fp53-vertebrates.nh%22%2C%22query%22%3A%22Human%22%2C%22highlights%22%3A%5B%22102-292%20DNA-binding%22%2C175%2C248%2C273%5D%2C%22region%22%3A%22170-290%22%2C%22columnTracks%22%3A%5B%7B%22name%22%3A%22ClinVar%22%2C%22color%22%3A%22%23c0392b%22%2C%22encoding%22%3A%7B%22y%22%3A%7B%22scale%22%3A%7B%22domainMax%22%3A8%7D%7D%7D%2C%22start%22%3A104%2C%22values%22%3A%5B2%2C1%2C0%2C0%2C2%2C4%5D%7D%5D%7D%7D
[live-layers-columntracks]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22height%22%3A380%2C%22treeAreaWidth%22%3A150%2C%22colWidth%22%3A12%2C%22rowHeight%22%3A18%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22scheme%22%3A%22clustalx_protein_dynamic%22%7D%7D%7D%7D%2C%22tracks%22%3A%7B%22conservation%22%3A%7B%22show%22%3Afalse%7D%2C%22property-conservation%22%3A%7B%22show%22%3Afalse%7D%7D%2C%22columnTracks%22%3A%5B%7B%22id%22%3A%22hydropathy%22%2C%22name%22%3A%22Hydropathy%22%2C%22mark%22%3A%22bar%22%2C%22values%22%3A%5B6.4%2C6.3%2C8.3%2C3.6%2C6.4%2C0%2C8.3%2C8.3%2C2.9%2C8.3%2C8.3%2C6.3%2C8.3%2C8.3%2C6.3%2C8.3%2C3.6%2C4.1%2C2.9%2C1%2C2.9%2C6.3%2C6.3%2C6.3%2C7.3%2C8.7%2C1%2C1%2C1.2999999999999998%2C8.3%2C7%2C4.1%2C3.7%2C1.2999999999999998%2C8.3%2C8.7%2C1%2C6.3%2C8.3%2C3.2%2C8.3%2C8.7%2C7%2C4.1%2C1%2C0%2C4.1%2C7.3%2C7.3%2C3.2%2C3.8%2C2.9%2C0.6000000000000001%2C3.8%2C0%2C0%2C1%2C6.3%2C1%2C1%2C8.3%2C1%2C8.7%2C4.1%2C1%2C8.7%2C1%2C8.3%2C4.1%2C4.1%2C4.1%2C2.9%2C4.1%2C6.3%2C4.1%2C3.7%2C8.3%2C1%2C2.9%2C8.3%2C6.3%2C8.3%2C1%2C4.1%2C3.7%2C8.3%2C1%2C0.6000000000000001%2C0%2C4.1%2C9%2C8.7%2C1%2C1%2C7%2C7%2C3.8%2C3.7%2C9%2C7%2C3.7%2C8.3%2C3.2%2C1%2C8.3%2C1%2C1%2C3.2%2C7%2C1%5D%2C%22encoding%22%3A%7B%22y%22%3A%7B%22scale%22%3A%7B%22domainMax%22%3A9%7D%7D%7D%2C%22color%22%3A%22%236a51a3%22%2C%22row%22%3A%22Human%22%2C%22height%22%3A55%7D%2C%7B%22id%22%3A%22chain%22%2C%22name%22%3A%22Chain%22%2C%22mark%22%3A%22text%22%2C%22values%22%3A%22SSSSSSSSSSSSSSSSSSSSSSSSBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC..AAAAAAAAAAAAAAAAAAAAA%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22scale%22%3A%7B%22domain%22%3A%5B%22S%22%2C%22B%22%2C%22C%22%2C%22A%22%2C%22.%22%5D%2C%22range%22%3A%5B%22%23bdbdbd%22%2C%22%234e79a7%22%2C%22%23e8e8e8%22%2C%22%23e15759%22%2C%22%23fafafa%22%5D%7D%7D%7D%2C%22row%22%3A%22Human%22%7D%2C%7B%22id%22%3A%22disulfides%22%2C%22name%22%3A%22Disulfide%20bonds%22%2C%22mark%22%3A%22link%22%2C%22arcs%22%3A%5B%7B%22start%22%3A31%2C%22end%22%3A96%7D%2C%7B%22start%22%3A43%2C%22end%22%3A109%7D%2C%7B%22start%22%3A95%2C%22end%22%3A100%7D%5D%2C%22color%22%3A%22%23b8860b%22%2C%22row%22%3A%22Human%22%2C%22height%22%3A70%7D%5D%2C%22msaFilehandle%22%3A%7B%22uri%22%3A%22data%2Finsulin.aln%22%7D%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Finsulin.nh%22%7D%7D%7D
[live-layers-highlights]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22height%22%3A340%2C%22treeAreaWidth%22%3A140%2C%22colWidth%22%3A2.4%2C%22rowHeight%22%3A18%2C%22relativeTo%22%3A%22Human%22%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22scheme%22%3A%22clustalx_protein_dynamic%22%7D%7D%7D%7D%2C%22tracks%22%3A%7B%22property-conservation%22%3A%7B%22show%22%3Afalse%7D%7D%2C%22highlights%22%3A%5B%7B%22row%22%3A%22Human%22%2C%22start%22%3A102%2C%22end%22%3A292%2C%22label%22%3A%22DNA-binding%22%2C%22color%22%3A%22rgba(255%2C140%2C0%2C0.15)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A325%2C%22end%22%3A356%2C%22label%22%3A%22Oligomerization%22%2C%22color%22%3A%22rgba(255%2C140%2C0%2C0.15)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A175%2C%22end%22%3A175%2C%22label%22%3A%22175%22%2C%22color%22%3A%22rgba(192%2C57%2C43%2C0.45)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A245%2C%22end%22%3A245%2C%22label%22%3A%22245%22%2C%22color%22%3A%22rgba(192%2C57%2C43%2C0.45)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A248%2C%22end%22%3A248%2C%22color%22%3A%22rgba(192%2C57%2C43%2C0.45)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A249%2C%22end%22%3A249%2C%22label%22%3A%22248%2F249%22%2C%22color%22%3A%22rgba(192%2C57%2C43%2C0.45)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A273%2C%22end%22%3A273%2C%22label%22%3A%22273%22%2C%22color%22%3A%22rgba(192%2C57%2C43%2C0.45)%22%7D%2C%7B%22row%22%3A%22Human%22%2C%22start%22%3A282%2C%22end%22%3A282%2C%22label%22%3A%22282%22%2C%22color%22%3A%22rgba(192%2C57%2C43%2C0.45)%22%7D%2C%7B%22rows%22%3A%5B%22Chicken%22%2C%22Turtle%22%2C%22Anole%22%2C%22Frog%22%2C%22Zebrafish%22%5D%2C%22label%22%3A%22non-mammals%22%2C%22color%22%3A%22rgba(78%2C121%2C167%2C0.22)%22%7D%5D%2C%22msaFilehandle%22%3A%7B%22uri%22%3A%22data%2Fp53%2Fp53-vertebrates.afa%22%7D%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Fp53%2Fp53-vertebrates.nh%22%7D%7D%7D
[live-layers-selection]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Ehuman%5CnMKAANSE%5Cn%3Emouse%5CnMKA-NSE%5Cn%3Echicken%5CnMKSANSE%22%7D%2C%22selection%22%3A%7B%22start%22%3A2%2C%22end%22%3A5%2C%22rows%22%3A%5B%22human%22%2C%22mouse%22%5D%7D%7D%7D
[live-layers-relative-to]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Ehuman%5CnMKAANSE%5Cn%3Emouse%5CnMKA-NSE%5Cn%3Echicken%5CnMKSANSE%22%7D%2C%22relativeTo%22%3A%22human%22%7D%7D
[live-layers-row-coordinates]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Ereference%5CnACGTACGTACGT---ACGTACGTACGTACGTACGT%5Cn%3Eread%5CnACGTACGTACGTTTTACGTACGTACGTACGTACGT%22%7D%2C%22relativeTo%22%3A%22reference%22%2C%22rowCoordinates%22%3A%5B%7B%22row%22%3A%22reference%22%2C%22name%22%3A%22chrX%22%2C%22start%22%3A146993531%7D%5D%2C%22tracks%22%3A%7B%22position-ruler%22%3A%7B%22show%22%3Atrue%7D%7D%7D%7D
[live-layers-clades]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22treeAreaWidth%22%3A260%2C%22colWidth%22%3A3%2C%22rowHeight%22%3A14%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22scheme%22%3A%22clustalx_protein_dynamic%22%7D%7D%7D%7D%2C%22tracks%22%3A%7B%22property-conservation%22%3A%7B%22show%22%3Afalse%7D%7D%2C%22msaFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem.afa%22%7D%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem.nwk%22%7D%2C%22treeMetadataFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem-rowdata.json%22%7D%2C%22height%22%3A700%2C%22labels%22%3A%7B%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22phenotype%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22broad-spectrum%22%2C%22extended-spectrum%22%2C%22inhibitor-resistant%20broad-spectrum%22%2C%22inhibitor-resistant%20extended-spectrum%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%2359a14f%22%2C%22%23b07aa1%22%5D%7D%7D%7D%7D%2C%22clades%22%3A%5B%7B%22mrca%22%3A%5B%22TEM-5%22%2C%22TEM-109%22%5D%2C%22tips%22%3A7%2C%22mark%22%3A%22band%22%2C%22color%22%3A%22%23fff3c4%22%7D%2C%7B%22mrca%22%3A%5B%22TEM-5%22%2C%22TEM-109%22%5D%2C%22tips%22%3A7%2C%22mark%22%3A%22bracket%22%2C%22color%22%3A%22%23b45309%22%2C%22label%22%3A%22cephalosporin%2C%207%22%7D%2C%7B%22mrca%22%3A%5B%22TEM-3%22%2C%22TEM-7%22%5D%2C%22tips%22%3A6%2C%22op%22%3A%22collapse%22%7D%5D%7D%7D
[live-layers-rowdata]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Educk%5CnMKAANSE%5Cn%3Echicken%5CnMKA-NSE%22%2C%22treeMetadata%22%3A%22%7B%5C%22duck%5C%22%3A%7B%5C%22clade%5C%22%3A%5C%222.3.4.4b%5C%22%7D%2C%5C%22chicken%5C%22%3A%7B%5C%22clade%5C%22%3A%5C%222.3.2.1c%5C%22%7D%7D%22%7D%7D%7D
[live-layers-features]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Ehuman%5CnMKAANSEMKAANSE%5Cn%3Emouse%5CnMKA-NSEMKA-NSE%22%7D%2C%22features%22%3A%5B%7B%22row%22%3A%22human%22%2C%22start%22%3A2%2C%22end%22%3A7%2C%22name%22%3A%22SH3%22%2C%22source%22%3A%22pfam%22%7D%2C%7B%22row%22%3A%22mouse%22%2C%22start%22%3A3%2C%22end%22%3A9%2C%22name%22%3A%22SH2%22%2C%22source%22%3A%22smart%22%7D%5D%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22source%22%7D%7D%7D%7D
[live-layers-encodings]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22treeAreaWidth%22%3A260%2C%22colWidth%22%3A3%2C%22rowHeight%22%3A14%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22scheme%22%3A%22clustalx_protein_dynamic%22%7D%7D%7D%7D%2C%22tracks%22%3A%7B%22property-conservation%22%3A%7B%22show%22%3Afalse%7D%7D%2C%22msaFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem.afa%22%7D%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem.nwk%22%7D%2C%22treeMetadataFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem-rowdata.json%22%7D%2C%22height%22%3A760%2C%22labels%22%3A%7B%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22phenotype%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22broad-spectrum%22%2C%22extended-spectrum%22%2C%22inhibitor-resistant%20broad-spectrum%22%2C%22inhibitor-resistant%20extended-spectrum%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%2359a14f%22%2C%22%23b07aa1%22%5D%7D%7D%7D%7D%2C%22branches%22%3A%7B%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22phenotype%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22broad-spectrum%22%2C%22extended-spectrum%22%2C%22inhibitor-resistant%20broad-spectrum%22%2C%22inhibitor-resistant%20extended-spectrum%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%2359a14f%22%2C%22%23b07aa1%22%5D%7D%7D%7D%7D%2C%22rows%22%3A%7B%22color%22%3A%7B%22field%22%3A%22subclass%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22CEPHALOSPORIN%22%5D%2C%22range%22%3A%5B%22%23e15759%22%5D%2C%22unknown%22%3A%22%22%7D%7D%7D%7D%7D
[live-layers-featurechannels]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22height%22%3A340%2C%22treeAreaWidth%22%3A215%2C%22colWidth%22%3A1.8%2C%22rowHeight%22%3A24%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22scheme%22%3A%22clustalx_protein_dynamic%22%7D%7D%7D%7D%2C%22tracks%22%3A%7B%22property-conservation%22%3A%7B%22show%22%3Afalse%7D%7D%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22description%22%2C%22scale%22%3A%7B%22scheme%22%3A%22set1%22%7D%7D%2C%22text%22%3A%7B%22field%22%3A%22description%22%7D%7D%2C%22msaFilehandle%22%3A%7B%22uri%22%3A%22data%2Fkinase.aln%22%7D%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Fkinase.nh%22%7D%2C%22gffFilehandle%22%3A%7B%22uri%22%3A%22data%2Fkinase-domains.gff%22%7D%7D%7D
[live-layers-residuecolor]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Ehuman%5CnMKAANSE%5Cn%3Emouse%5CnMKA-NSE%22%7D%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22domain%22%3A%5B%22K%22%2C%22R%22%2C%22D%22%2C%22E%22%5D%2C%22range%22%3A%5B%22%231f77b4%22%2C%22%231f77b4%22%2C%22%23d62728%22%2C%22%23d62728%22%5D%7D%7D%7D%7D%7D%7D
[live-layers-marks]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Eref%5CnTTACGGATCAGTCCGATT--AGCATCGTTACA%5Cn%3Er1%5CnTTACGGATCAGTCCGATT--AGCATCGTTACA%5Cn%3Er2%5CnTTACGGATTAGTCCGATT--AGCATCGTTACA%5Cn%3Er3%5CnTTACGGATCAGTCCGATTGTAGCATCGTTACA%5Cn%3Er4%5CnTTACGGATCAGTCTGATT--AGCATCGT-ACA%22%7D%2C%22relativeTo%22%3A%22ref%22%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22field%22%3A%22letter%22%2C%22scale%22%3A%7B%22scheme%22%3A%22jbrowse_dna%22%7D%7D%7D%7D%2C%22features%22%3A%5B%7B%22row%22%3A%22ref%22%2C%22start%22%3A5%2C%22end%22%3A22%2C%22name%22%3A%22exon%201%22%2C%22type%22%3A%22exon%22%7D%2C%7B%22row%22%3A%22r1%22%2C%22start%22%3A4%2C%22end%22%3A4%2C%22type%22%3A%225mC%22%2C%22probability%22%3A96%7D%2C%7B%22row%22%3A%22r1%22%2C%22start%22%3A14%2C%22end%22%3A14%2C%22type%22%3A%225mC%22%2C%22probability%22%3A91%7D%2C%7B%22row%22%3A%22r1%22%2C%22start%22%3A24%2C%22end%22%3A24%2C%22type%22%3A%225mC%22%2C%22probability%22%3A9%7D%2C%7B%22row%22%3A%22r2%22%2C%22start%22%3A4%2C%22end%22%3A4%2C%22type%22%3A%225mC%22%2C%22probability%22%3A88%7D%2C%7B%22row%22%3A%22r2%22%2C%22start%22%3A14%2C%22end%22%3A14%2C%22type%22%3A%225mC%22%2C%22probability%22%3A83%7D%2C%7B%22row%22%3A%22r2%22%2C%22start%22%3A24%2C%22end%22%3A24%2C%22type%22%3A%225mC%22%2C%22probability%22%3A14%7D%2C%7B%22row%22%3A%22r3%22%2C%22start%22%3A4%2C%22end%22%3A4%2C%22type%22%3A%225mC%22%2C%22probability%22%3A97%7D%2C%7B%22row%22%3A%22r3%22%2C%22start%22%3A14%2C%22end%22%3A14%2C%22type%22%3A%225mC%22%2C%22probability%22%3A79%7D%2C%7B%22row%22%3A%22r3%22%2C%22start%22%3A26%2C%22end%22%3A26%2C%22type%22%3A%225mC%22%2C%22probability%22%3A6%7D%2C%7B%22row%22%3A%22r4%22%2C%22start%22%3A4%2C%22end%22%3A4%2C%22type%22%3A%225mC%22%2C%22probability%22%3A92%7D%2C%7B%22row%22%3A%22r4%22%2C%22start%22%3A24%2C%22end%22%3A24%2C%22type%22%3A%225mC%22%2C%22probability%22%3A11%7D%5D%2C%22marks%22%3A%5B%7B%22mark%22%3A%22features%22%2C%22filter%22%3A%5B%7B%22field%22%3A%22type%22%2C%22oneOf%22%3A%5B%225mC%22%5D%7D%5D%2C%22height%22%3A%7B%22band%22%3A1%7D%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22probability%22%2C%22scale%22%3A%7B%22type%22%3A%22linear%22%2C%22domainMin%22%3A0%2C%22domainMax%22%3A100%2C%22range%22%3A%5B%22%230000ff%22%2C%22%23ff0000%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%225mC%20%25%22%7D%7D%7D%7D%2C%7B%22mark%22%3A%22features%22%2C%22filter%22%3A%5B%7B%22field%22%3A%22type%22%2C%22oneOf%22%3A%5B%22exon%22%5D%7D%5D%2C%22height%22%3A3%2C%22encoding%22%3A%7B%22color%22%3A%7B%22value%22%3A%22%23333333%22%7D%7D%7D%5D%2C%22height%22%3A140%2C%22colWidth%22%3A20%2C%22rowHeight%22%3A22%2C%22treeAreaWidth%22%3A90%2C%22tracks%22%3A%7B%22conservation%22%3A%7B%22show%22%3Afalse%7D%7D%7D%7D
[live-layers-rowpanels]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22treeAreaWidth%22%3A260%2C%22colWidth%22%3A3%2C%22rowHeight%22%3A14%2C%22residues%22%3A%7B%22encoding%22%3A%7B%22fill%22%3A%7B%22scale%22%3A%7B%22scheme%22%3A%22clustalx_protein_dynamic%22%7D%7D%7D%7D%2C%22tracks%22%3A%7B%22property-conservation%22%3A%7B%22show%22%3Afalse%7D%7D%2C%22msaFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem.afa%22%7D%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem.nwk%22%7D%2C%22treeMetadataFilehandle%22%3A%7B%22uri%22%3A%22data%2Ftem%2Ftem-rowdata.json%22%7D%2C%22height%22%3A830%2C%22labels%22%3A%7B%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22phenotype%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22broad-spectrum%22%2C%22extended-spectrum%22%2C%22inhibitor-resistant%20broad-spectrum%22%2C%22inhibitor-resistant%20extended-spectrum%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%2359a14f%22%2C%22%23b07aa1%22%5D%7D%7D%7D%7D%2C%22rowPanels%22%3A%5B%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22phenotype%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22broad-spectrum%22%2C%22extended-spectrum%22%2C%22inhibitor-resistant%20broad-spectrum%22%2C%22inhibitor-resistant%20extended-spectrum%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%2359a14f%22%2C%22%23b07aa1%22%5D%7D%7D%7D%2C%22width%22%3A14%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20104%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22104%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20164%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22164%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20238%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22238%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20240%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22240%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%2069%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%2269%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20244%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22244%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20276%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22276%22%7D%2C%7B%22mark%22%3A%22rect%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22Ambler%20265%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22C%22%2C%22D%22%2C%22E%22%2C%22G%22%2C%22H%22%2C%22I%22%2C%22K%22%2C%22L%22%2C%22M%22%2C%22N%22%2C%22R%22%2C%22S%22%2C%22T%22%2C%22V%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23f28e2b%22%2C%22%23e15759%22%2C%22%2376b7b2%22%2C%22%2359a14f%22%2C%22%23edc948%22%2C%22%23b07aa1%22%2C%22%23ff9da7%22%2C%22%239c755f%22%2C%22%23bab0ac%22%2C%22%2386bcb6%22%2C%22%23d37295%22%2C%22%23a0cbe8%22%2C%22%238cd17d%22%5D%7D%2C%22legend%22%3A%7B%22title%22%3A%22residue%22%7D%7D%7D%2C%22width%22%3A12%2C%22name%22%3A%22265%22%7D%5D%7D%7D
[live-layers-featurespanel]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22treeAreaWidth%22%3A240%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Fneighborhoods%2FtrpB.nwk%22%7D%2C%22gffFilehandle%22%3A%7B%22uri%22%3A%22data%2Fneighborhoods%2Ftrp-neighborhoods.gff%22%7D%2C%22height%22%3A430%2C%22rowHeight%22%3A26%2C%22rowPanels%22%3A%5B%7B%22mark%22%3A%22features%22%2C%22coordinates%22%3A%22sequence%22%2C%22width%22%3A1080%2C%22name%22%3A%22trp%20neighborhood%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22role%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22trp%22%2C%22regulator%22%2C%22pseudogene%22%2C%22other%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%23f28e2b%22%2C%22%23d9d9d9%22%5D%7D%7D%2C%22text%22%3A%7B%22field%22%3A%22Name%22%7D%7D%2C%22transform%22%3A%5B%7B%22type%22%3A%22align%22%2C%22on%22%3A%22trpB%22%7D%5D%7D%5D%7D%7D
[live-layers-strandpile]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22treeAreaWidth%22%3A240%2C%22treeFilehandle%22%3A%7B%22uri%22%3A%22data%2Fneighborhoods%2FtrpB.nwk%22%7D%2C%22gffFilehandle%22%3A%7B%22uri%22%3A%22data%2Fneighborhoods%2Ftrp-neighborhoods.gff%22%7D%2C%22height%22%3A530%2C%22rowHeight%22%3A34%2C%22rowPanels%22%3A%5B%7B%22mark%22%3A%22features%22%2C%22coordinates%22%3A%22sequence%22%2C%22width%22%3A1080%2C%22name%22%3A%22trp%20neighborhood%22%2C%22encoding%22%3A%7B%22color%22%3A%7B%22field%22%3A%22role%22%2C%22scale%22%3A%7B%22domain%22%3A%5B%22trp%22%2C%22regulator%22%2C%22pseudogene%22%2C%22other%22%5D%2C%22range%22%3A%5B%22%234e79a7%22%2C%22%23e15759%22%2C%22%23f28e2b%22%2C%22%23d9d9d9%22%5D%7D%7D%2C%22text%22%3A%7B%22field%22%3A%22Name%22%7D%7D%2C%22transform%22%3A%5B%7B%22type%22%3A%22align%22%2C%22on%22%3A%22trpB%22%7D%5D%2C%22position%22%3A%22strandpile%22%7D%5D%7D%7D
[live-layers-rows]:
  https://gmod.org/JBrowseMSA/demo/#data=%7B%22msaview%22%3A%7B%22type%22%3A%22MsaView%22%2C%22data%22%3A%7B%22msa%22%3A%22%3Educk%5CnMKAANSE%5Cn%3Echicken%5CnMKA-NSE%5Cn%3Egoose%5CnMKAANSE%5Cn%3Eswan%5CnMKAGNSE%22%2C%22treeMetadata%22%3A%22%7B%5C%22duck%5C%22%3A%7B%5C%22host%5C%22%3A%5C%22wild%5C%22%2C%5C%22year%5C%22%3A2021%7D%2C%5C%22chicken%5C%22%3A%7B%5C%22host%5C%22%3A%5C%22poultry%5C%22%2C%5C%22year%5C%22%3A2015%7D%2C%5C%22goose%5C%22%3A%7B%5C%22host%5C%22%3A%5C%22poultry%5C%22%2C%5C%22year%5C%22%3A2022%7D%2C%5C%22swan%5C%22%3A%7B%5C%22host%5C%22%3A%5C%22wild%5C%22%2C%5C%22year%5C%22%3A2009%7D%7D%22%7D%2C%22rows%22%3A%7B%22filter%22%3A%5B%7B%22field%22%3A%22year%22%2C%22range%22%3A%5B2010%2Cnull%5D%7D%5D%2C%22sort%22%3A%5B%7B%22field%22%3A%22year%22%2C%22order%22%3A%22descending%22%7D%5D%7D%2C%22facet%22%3A%7B%22field%22%3A%22host%22%2C%22sort%22%3A%5B%22wild%22%5D%7D%7D%7D
