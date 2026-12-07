# Usage

## Zero-config component (recommended)

The simplest way to use react-msaview in a React app. Handles model creation,
width measurement, and theming automatically.

```sh
npm install react-msaview @jbrowse/core@next mobx@7 mobx-react@10 \
  @jbrowse/mobx-state-tree@6 @mui/material@9 @mui/icons-material@9 \
  @emotion/react @emotion/styled react react-dom
```

```tsx
import { MSAViewer } from 'react-msaview'

export default function App() {
  // backticks, so each \n becomes a newline
  return (
    <MSAViewer
      msa={`>human\nMKAANSE\n>mouse\nMKA-NSE`}
      tree="(human:0.1,mouse:0.2);"
      residues={{
        encoding: { fill: { scale: { scheme: 'clustal' } } },
      }}
    />
  )
}
```

A file the browser can fetch goes in by URL:

```tsx
<MSAViewer
  msaUrl="https://jbrowse.org/genomes/multiple_sequence_alignments/pfam-cov2.stock"
  gffUrl="https://jbrowse.org/genomes/multiple_sequence_alignments/pfam-cov2-domains.gff"
/>
```

The install line pins the majors the viewer shares with `@jbrowse/core`;
[Troubleshooting](#troubleshooting) lists the errors a second copy throws.

Props:

| Prop                | Type                     | Description                                                                                                                                                                                                           |
| ------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `msa`               | `string`                 | Alignment text (FASTA, Stockholm, Clustal, A3M, EMF)                                                                                                                                                                  |
| `tree`              | `string`                 | Newick tree text                                                                                                                                                                                                      |
| `gff`               | `string`                 | Annotations to overlay (GFF3 text)                                                                                                                                                                                    |
| `features`          | `Feature[]`              | Annotations as JSON: `{row, start, end, name, ...}`, drawn with the GFF's                                                                                                                                             |
| `msaFilehandle`     | `FileLocation`           | Remote file location for alignment                                                                                                                                                                                    |
| `treeFilehandle`    | `FileLocation`           | Remote file location for tree                                                                                                                                                                                         |
| `gffFilehandle`     | `FileLocation`           | Remote file location for domain GFF                                                                                                                                                                                   |
| `msaUrl`            | `string`                 | URL of the alignment; `msaFilehandle` wins when both are set                                                                                                                                                          |
| `treeUrl`           | `string`                 | URL of the Newick tree; `treeFilehandle` wins when both are set                                                                                                                                                       |
| `gffUrl`            | `string`                 | URL of the GFF; `gffFilehandle` wins when both are set                                                                                                                                                                |
| `residues`          | `Residues`               | `{encoding: {fill, color}}`: the residue colors of the cells and of the letters, each a scheme or a letter map (see below)                                                                                            |
| `height`            | `number`                 | Widget height in pixels                                                                                                                                                                                               |
| `colWidth`          | `number`                 | Per-column width in pixels (horizontal zoom)                                                                                                                                                                          |
| `rowHeight`         | `number`                 | Per-row height in pixels (vertical zoom)                                                                                                                                                                              |
| `allowedGappyness`  | `number`                 | Hide columns at least this percent gaps (default 100, hide nothing)                                                                                                                                                   |
| `relativeTo`        | `string`                 | Row name to diff every other row against; matches draw as `.`                                                                                                                                                         |
| `treeAreaWidth`     | `number`                 | Fixed width of the tree/label gutter; unset fits it to the labels and the tree                                                                                                                                        |
| `columnTracks`      | `ColumnTrackSpec[]`      | Tracks supplied as data (see below)                                                                                                                                                                                   |
| `highlights`        | `Highlight[]`            | Labeled highlights (see below)                                                                                                                                                                                        |
| `highlightColumns`  | `number[]`               | Columns (1-based, like `highlights`), one band per run of adjacent columns                                                                                                                                            |
| `clades`            | `Clade[]`                | Tree clades with a mark over them or an op on their node                                                                                                                                                              |
| `residueMappings`   | `ResidueMapping[]`       | Structure residue for each residue of a row                                                                                                                                                                           |
| `rowCoordinates`    | `RowCoordinates[]`       | `{row, start, name?}`: the coordinates the ruler and tooltips number a row's residues in                                                                                                                              |
| `rowData`           | `Record<string, ...>`    | Extra fields per row name, such as a lineage or a host                                                                                                                                                                |
| `labels`            | `Labels`                 | The tip labels: `encoding.color` paints them from a `rowData` field, `encoding.text` names the field they draw                                                                                                        |
| `branches`          | `Branches`               | The tree edges: `show: false` leaves a label gutter, `lengths: false` draws a cladogram, and `encoding.color` colors a clade's edges from a `rowData` field                                                           |
| `nodes`             | `Nodes`                  | The internal nodes: `show` the bubbles, `labels.show` their labels, `encoding.color` fills the bubbles from the support value                                                                                         |
| `encoding`          | `FeatureEncodingSpec`    | What every feature mark, features panel and features track reads where it names none: `color` and `text` over a field of the feature table                                                                            |
| `rowPanels`         | `RowPanelSpec[]`         | Panels between the tree and the alignment, one cell per row                                                                                                                                                           |
| `rows`              | `Rows`                   | The row axis: `filter` by `rowData` fields, `sort` by row names and fields, and `tree: {order, root}` (`branchLength` (default), `input`, `ladderize`, `ladderizeReverse`; `'midpoint'` or `{outgroup: [tip names]}`) |
| `facet`             | `FacetSpec`              | Band the rows by a `rowData` field: `{field, sort?}`, or the field name                                                                                                                                               |
| `marks`             | `AlignmentMarkSpec[]`    | The feature marks drawn over the alignment's cells; unset draws one over every feature                                                                                                                                |
| `region`            | `Region`                 | Zoom to `{row, start, end}` residues, or `{start, end}` columns                                                                                                                                                       |
| `selection`         | `MsaSelection`           | The selected block: `{start, end}` columns and optional `rows` names                                                                                                                                                  |
| `trimToSelection`   | `boolean`                | Hide every column outside `selection` (default false)                                                                                                                                                                 |
| `hideHeader`        | `boolean`                | Leave out the toolbar, for a page drawing its own controls                                                                                                                                                            |
| `theme`             | `string \| ThemeOptions` | `'light'` (default), `'dark'`, or MUI theme options merged over JBrowse's                                                                                                                                             |
| `onCellHover`       | `(cell) => void`         | The cell under the pointer (see below)                                                                                                                                                                                |
| `onCellClick`       | `(cell) => void`         | The cell a click pinned, or `undefined` when a click clears it                                                                                                                                                        |
| `onViewportChange`  | `(viewport) => void`     | The alignment columns on screen                                                                                                                                                                                       |
| `onSelectionChange` | `(selection) => void`    | The selected block after each change, or `undefined` when it clears                                                                                                                                                   |
| `onModel`           | `(model) => void`        | The model the viewer built, for the model API below                                                                                                                                                                   |

The viewer applies a changed prop to the mounted model, so a host can put a
control on one without re-fetching the alignment. Each prop updates only its own
setting, so the host's next render keeps a change made inside the viewer, such
as a scheme picked from the menu or a row dragged taller. The viewer compares
the data layers (`highlights`, `features`, `clades`, `columnTracks`,
`residueMappings`, `rowCoordinates`, `rowData`, `labels`, `branches`, `nodes`,
`encoding`, `rowPanels`, `rows`, `facet`, `marks`, `highlightColumns`),
`selection` and the filehandles by content, so passing a freshly computed array
or location object on every render costs nothing. A new `msa` or `tree` string,
or an `msaUrl`, `treeUrl`, `msaFilehandle` or `treeFilehandle` pointing
somewhere else, builds a new model and resets the view. A new `gff`, `gffUrl` or
`gffFilehandle` replaces the annotations and keeps the view.

### Events

`onCellHover` and `onCellClick` receive a `Cell` in the coordinates highlights
use: `column` is the 1-based column of the file, counting hidden gappy columns,
and `residue` is the 1-based position in that row's own sequence, absent on a
gap. A pointer over a track gives a column and no row. `onViewportChange`
receives `{startColumn, endColumn}`, 1-based and inclusive, after each scroll,
zoom and resize that changes them.

```tsx
const [clicked, setClicked] = useState<Cell>()

return (
  <>
    <MSAViewer msa={msa} tree={tree} hideHeader onCellClick={setClicked} />
    {clicked?.residue ? (
      <p>
        {clicked.row} residue {clicked.residue} ({clicked.letter})
      </p>
    ) : null}
  </>
)
```

`onSelectionChange` receives the block the reader selected, in the coordinates
of the `selection` prop: `start` and `end` count the file's columns, hidden
gappy ones included, and `rows` names the selected rows, absent when the block
spans every row. A shift-drag on the alignment selects a block, a drag along a
track selects columns across every row, and Escape clears it. Pass the value
back as `selection` to keep it in the host's state. The viewer compares the prop
by content, so passing back the value it reported leaves the view as it is.

```tsx
const [selection, setSelection] = useState<MsaSelection>()

return (
  <MSAViewer msa={msa} selection={selection} onSelectionChange={setSelection} />
)
```

### Data layers

`highlights`, `columnTracks` and `residueMappings` take data the host computed:
a labeled band over a residue or column range, a bar, rect, text, link or
features track above the alignment, and the residue-by-residue correspondence
between a row and a structure. Each is also a model property, so it travels in a
shared URL and the SVG export draws it.

```tsx
<MSAViewer
  msa={msa}
  tree={tree}
  highlights={[
    { row: 'human', start: 248, end: 248, label: 'R248Q · 651/658 R' },
    { start: 40, end: 60, label: 'NES', color: 'rgba(0,120,255,0.25)' },
    { rows: ['beluga', 'dolphin'], label: 'frameshift carriers' },
  ]}
  columnTracks={[
    {
      id: 'dnds',
      name: 'dN/dS',
      mark: 'bar',
      values: dnds,
      encoding: { y: { scale: { domainMax: 2 } } },
      row: 'human',
    },
  ]}
/>
```

`clades` marks a clade of the tree with a band or a bracket, and collapses,
focuses or rotates it. `rowData` is a field table keyed by row name. `labels`
and `branches` color the tip labels and branches by a `rowData` field,
`rows.color` washes the rows by one, `nodes` colors the node bubbles by their
support values, and `encoding` colors the annotation spans by a field of the
GFF. `rowPanels` draws per-row panels between the tree and the alignment:
colored strips, or the GFF's spans as gene arrows. `rows` filters the rows by a
`rowData` field, puts the rows it names first, and without a tree sorts the rest
by fields; `facet` stacks them in labelled bands. `marks` lists the feature
marks the alignment draws over its cells, each over the features its `filter`
passes, so modification calls can fill the cells over the residue colors while
exons draw as bars under the row.

The [layers reference](https://gmod.org/JBrowseMSA/layers) lists every field of
every layer, with examples, and the coordinate rules they share. At runtime
`model.setHighlights(list)`, `model.setClades(list)`,
`model.setColumnTracks(tracks)`, `model.setRowData(table)` and
`model.setRowPanels(panels)` replace what the props set.

### One panel in your own page

A purpose-built page usually shows less than the standalone app. With the
phylogeny off, the gutter holds only the row labels and sizes itself to them:

```tsx
const [expanded, setExpanded] = useState(false)
const [diff, setDiff] = useState(false)

return (
  <>
    <button onClick={() => setDiff(d => !d)}>Diff vs reference</button>
    <button onClick={() => setExpanded(e => !e)}>
      {expanded ? 'Collapse' : 'Expand'}
    </button>
    <MSAViewer
      msaUrl={msaUrl}
      gffUrl={gffUrl}
      branches={{ show: false }}
      relativeTo={diff ? referenceRow : undefined}
      height={expanded ? 760 : 420}
    />
  </>
)
```

Both toggles update the mounted viewer, so flipping one does not re-fetch the
alignment. Use `branches={{ show: false }}` whenever there is no tree to draw,
such as for a reference-projected reconstruction with no meaningful guide tree.
The gutter then fits the labels alone.

The component pulls in `@jbrowse/core`, MUI and mobx and renders to canvas, so
in a server-rendered app (Next.js, Astro, Remix) load it on the client only,
with `React.lazy` inside a `Suspense` or the framework's equivalent.

## Advanced: model-based API

For state the props do not cover, such as hiding gappy columns, collapsing
clades or reading what the user selected, use the model. A `ref` on `MSAViewer`
holds the model it built, and `onModel` reports each one, so the component still
measures the width and provides the theme. When a new alignment or tree builds a
new model, the ref holds that one.

```tsx
const viewer = useRef<MsaViewModel>(null)

return (
  <>
    <button onClick={() => viewer.current?.setHideGaps(true)}>Hide gaps</button>
    <MSAViewer ref={viewer} msaUrl={msaUrl} />
  </>
)
```

To build the model yourself, use `MSAModelF` and render it with `MSAView`, which
leaves setting the width to you:

```tsx
import { MSAView, MSAModelF } from 'react-msaview'

export default function App() {
  const model = MSAModelF().create({
    type: 'MsaView',
    data: {
      msa: 'string containing stockholm, clustalw, or multi-fasta msa here',
      tree: 'string containing newick formatted tree here',
    },
  })

  model.setWidth(1800)

  return (
    <div style={{ border: '1px solid black', margin: 20 }}>
      <MSAView model={model} />
    </div>
  )
}
```

`MSAView` takes `toolbarStart` and `toolbarEnd`, which render your own controls
at either end of the viewer's toolbar, so a host app's buttons sit in the
viewer's one bar:

```tsx
<MSAView model={model} toolbarEnd={<Button onClick={share}>Share</Button>} />
```

`MSAView` also takes `examples`, which renders your own node on the empty screen
where the file inputs are. It sits above the inputs by default, and
`examplesBelow` moves it under them. Without `examples`, the viewer lists its
built-in examples:

```tsx
<MSAView model={model} examples={<MyExamples />} examplesBelow />
```

The model exposes actions for programmatic control:

```ts
model.setResidueScale({ scheme: 'clustal' })
model.setRowHeight(20)
model.setColWidth(16)
model.toggleCollapsed('node-id')
model.fit() // fit both axes

// transient highlights, keyed by owner, so a structure viewer's hover and a
// genome view's each clear only their own. Not persisted, unlike the
// `highlights` prop.
model.applyHighlight('protein3d', [{ row: 'human', start: 58, end: 58 }])
model.clearHighlight('protein3d')
```

A host that composes `MSAModelF` into its own model can set its own default for
`colWidth`, `rowHeight`, `labels.align`, `residues`, `text`, and which tracks
start shown. The snapshot leaves out a value equal to the host's default and
keeps any other, the library's default included, so a session that sets
`rowHeight: 16` reopens at 16. `resetZoom`, `fit` and the wheel zoom's stop at
the default cell size use the host's numbers.

```ts
const TView = types.compose(
  'TView',
  MSAModelF({
    defaults: {
      rowHeight: 12,
      labels: { align: 'right' },
      residues: {
        encoding: {
          fill: { field: 'letter', scale: { scheme: 'jbrowse_dna' } },
        },
      },
      tracks: { 'position-ruler': { show: true } },
    },
  }),
  types.model({ type: types.literal('TView') }),
)
```

`tracks` takes the shape of the property: a track id and whether it starts
shown. The library starts `position-ruler` and `sequence-logo` hidden, and
`model.tracks` holds only the `show` choices that differ from the default in
effect, beside any height a divider drag set.

A `residues` default is the whole part a view leaving `residues` out draws, and
a channel naming no `scheme` takes the scheme it names. A view on that host
writes `residues: {encoding: {fill: {}}}` to hand the cells to the feature
marks, as the library's default does. Read `model.resolvedResidues` for the
channels in effect.

### Text style

`text` sets the family and base size of the view's labels, headings and ticks,
as ggplot2's `base_family` and `base_size` do:

```ts
MSAModelF({ defaults: { text: { family: 'Inter, sans-serif', size: 12 } } })
```

The ruler and axis ticks, the clade labels and the legend items draw at 0.8 of
`size`. The row panel headers, the highlight labels, the text panels and the
legend titles draw at `size`. The tip labels, the track labels and the residue
letters keep the size the row height gives them and take the family. Under a
`size`, the row panel header band is as tall as its headers need. With `text`
unset, every label draws at its own size in sans-serif.

`text` lives on the model and stays out of the snapshot, so a shared link opens
in the host's style. `model.setText(text)` changes it, and `undefined` restores
the library's sizes. `model.exportSVG({..., text})` and `renderToSvg` take a
`text` that applies to that export alone. Where the page loads a webfont, the
view measures and draws again once `document.fonts` reports it loaded.

A text row panel with `width: 'fit'` takes the width of its widest text at the
size it draws at most, plus its padding.

## Using react-msaview in a plain HTML file with UMD bundle

`mount` renders `MSAViewer` into an element and takes the same props. `update`
merges new props over the current ones, and `destroy` unmounts the viewer.

```html
<html>
  <head>
    <script
      crossorigin
      src="https://unpkg.com/react-msaview/bundle/index.js"
    ></script>
  </head>
  <body>
    <div id="viewer"></div>
    <p id="clicked"></p>
    <script>
      const { mount } = window.ReactMSAView
      const viewer = mount(document.getElementById('viewer'), {
        msaUrl: 'http://path/to/msa.stock',
        treeUrl: 'http://path/to/tree.nh',
        height: 400,
        onCellClick: cell => {
          document.getElementById('clicked').textContent = cell
            ? `${cell.row} residue ${cell.residue}`
            : ''
        },
      })
      viewer.update({
        residues: { encoding: { fill: { scale: { scheme: 'clustal' } } } },
      })
    </script>
  </body>
</html>
```

The bundle also exports `MSAModelF`, `MSAView`, `React` and `createRoot` for a
page that builds the model itself, as in the model-based API above.

The bundle is 452 KB gzipped. A page can show an SVG of the viewer's first
frame, drawn by `react-msaview-cli export-svg --props`, and load the bundle when
the reader clicks;
[An alignment on your own page, static first](https://gmod.org/JBrowseMSA/tutorials/static_first)
builds one and measures it.

## As a custom element

`defineMsaElement()` registers `<jbrowse-msa>`, which renders `MSAViewer` from
attributes and properties, for a page that writes HTML instead of JavaScript
components.

```html
<script src="https://unpkg.com/react-msaview/bundle/index.js"></script>
<script>
  window.ReactMSAView.defineMsaElement()
</script>

<jbrowse-msa
  msa-url="https://example.org/family.stock"
  tree-url="https://example.org/family.nh"
  color-scheme="clustalx_protein_dynamic"
  height="400"
  hide-header
></jbrowse-msa>
```

Attributes: `msa-url`, `tree-url`, `gff-url`, `color-scheme`, `height`,
`hide-header`, `theme`, `tree-area-width`, `reference-row` and `loading`.
Properties: `msa`, `tree` and `gff` text, `features`, `residues`, `highlights`,
`columnTracks`, `residueMappings` and `selection`. The `color-scheme` attribute
names a built-in scheme, the `scale.scheme` of `residues.encoding.fill`, and the
`residues` property wins over it while set. Reading `selection` gives the block
the reader selected. The element dispatches `cell-hover`, `cell-click`,
`viewport-change` and `selection-change` events whose `detail` is the value the
matching `MSAViewer` callback receives.

Inside a [Nightingale](https://github.com/ebi-webcomponents/nightingale)
`<nightingale-manager>`, the element registers with the manager like a
Nightingale component. It follows the `display-start`, `display-end` and
`highlight` attributes the manager writes, and reports its own range and hovered
residue back as `change` events. Nightingale positions count the residues of one
protein, so `reference-row` names the alignment row that protein is, and the
element converts between its residues and the alignment's columns. Give the
manager `reflected-attributes="display-start,display-end,highlight"`. The
examples page has a live one beside Nightingale's navigation and sequence
tracks.

`loading="lazy"` mounts the viewer once the element comes within 200 pixels of
the viewport, the way `<img loading="lazy">` loads its image. Until then the
element shows its own children and reserves the viewer's height, so an `<img>`
of the first frame, drawn by `react-msaview-cli export-svg --viewport`, stands
in for it:

```html
<script
  async
  src="https://unpkg.com/react-msaview/bundle/index.js"
  onload="ReactMSAView.defineMsaElement()"
></script>

<jbrowse-msa
  loading="lazy"
  height="360"
  hide-header
  msa-url="https://example.org/family.aln"
  tree-url="https://example.org/family.nh"
>
  <img src="family.svg" alt="The family's alignment under its tree" />
</jbrowse-msa>
```

The `async` script leaves the page's first paint to the image, and the viewer
fetches its files and builds its model only when the reader scrolls near it.

## R package (ggmsaview)

[ggmsaview](https://gmod.org/JBrowseMSA/r-package) wraps MSAViewer as an R
htmlwidget that takes ape, Biostrings, ggtree and treeio objects directly, and
draws the same view as a ggplot2 figure.

## Color schemes

**Protein:** clustal, maeditor, lesk, cinema, flower, clustalx_protein,
jalview_taylor, jalview_zappo, jalview_hydrophobicity, jalview_buried,
jalview_prophelix, jalview_propstrand, jalview_propturn

**Nucleotide:** nucleotide, jbrowse_dna, rainbow_dna, clustalx_dna

**Dynamic (per-column):** clustalx_protein_dynamic, percent_identity_dynamic,
blosum62_dynamic

**No residue colors:** none

### The residues prop

`residues` holds the residue colors, `{encoding: {fill, color}}`. `fill` colors
each cell and `color` each letter, each through `scale`, whose `scheme` names
one of the schemes above. A `fill` writing no `field` reads `feature`: while a
feature mark draws a feature, a loaded GFF's domains take the cells they cover
and every other cell draws plain, and with no feature drawn the cells take the
scale. `field: 'letter'` keeps the residue colors in every cell and draws each
domain as a bar under its row. A view may write both channels, such as cells by
one scheme and letters by another:

```tsx
<MSAViewer
  msaUrl={msaUrl}
  residues={{
    encoding: {
      fill: { field: 'letter', scale: { scheme: 'clustalx_protein_dynamic' } },
      color: { scale: { domain: ['C'], range: ['#ffff00'] } },
    },
  }}
/>
```

With `residues` left out, the fill reads `feature` through `maeditor`.

`scale` also takes `domain`, naming residue letters, and `range`, their colors,
for coloring only the residues a host cares about:

```tsx
<MSAViewer
  msa={msa}
  residues={{
    encoding: {
      fill: {
        scale: {
          domain: ['K', 'R', 'D'],
          range: ['#1f77b4', '#1f77b4', '#d62728'],
        },
      },
    },
  }}
/>
```

The viewer upper-cases every row before coloring it, as the built-in schemes
expect, so a listed letter matches in either case: `k` or `K` colors every
lysine, whether the file writes it `k` or `K`. Every letter `domain` leaves out
is uncolored, gaps included; list `-` and `.` to color them. A `domain` wins
over `scheme`, and picking a scheme under **Settings → Color** drops it.
[docs/layers.md](https://gmod.org/JBrowseMSA/layers#residues) lists the members.

### Painting another view with the scheme

`schemeResidueColor(model)` returns a function from a row name and a 1-based
residue to the hex color the active scheme gives that residue, or `undefined`
where the scheme leaves it uncolored or its column is hidden. Call it inside a
MobX reaction and a new scheme, a hidden gap column or a collapsed clade re-runs
the caller. The
[structure link page](https://gmod.org/JBrowseMSA/tutorials/structure_link) uses
it with `rowResidue` to paint a Mol\* structure in the alignment's colors.

## Troubleshooting

### Two copies of mobx-state-tree or MUI

The viewer shares mobx, mobx-state-tree and MUI with `@jbrowse/core`, and the
app needs exactly one copy of each. The install line in the
[zero-config section](#zero-config-component-recommended) pins those majors.
Without the pins, npm resolves each peer to its own latest major and installs a
second copy:

- Two copies of mobx-state-tree: the first render throws "Identifier types can
  only be instantiated as direct child of a model type".
- Two copies of MUI: a theme built by one copy reaches components from the
  other, which also throws.

The pinned versions are the ones `@jbrowse/core` 5 depends on, and react-msaview
needs mobx 7. Core 5 is published under the `next` tag until its release, after
which `@jbrowse/core@5` replaces `@next`.

CI installs that line outside the workspace with plain npm and renders the quick
start in a headless browser (`scripts/npm-smoke.mjs`), so a broken install line
fails CI.

## API

See the auto-generated API docs:
[packages/lib/apidocs/MsaView.md](https://github.com/GMOD/JBrowseMSA/blob/main/packages/lib/apidocs/MsaView.md)

The model source is in `packages/lib/src/model.ts`. react-msaview uses
MobX-state-tree models; components wrapped with `observer` from mobx-react
automatically re-render when observed model properties change.

## See also

- [Interactive examples](https://gmod.org/JBrowseMSA/examples): copyable source
  for each usage pattern shown above.
- [User guide](https://gmod.org/JBrowseMSA/guide): a tour of the app, file
  formats, and features.
