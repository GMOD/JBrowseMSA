---
name: grammar-with-the-host
description:
  What is still open after react-msaview 12.0 took jbrowse-components' grammar:
  the spellings ggmsaview and jbrowse-plugin-msaview owe, and the gaps left.
---

# Grammar with the host

12.0 respelled the snapshot in jbrowse-components' grammar
(`plugins/marks/src/LinearMarkDisplay/configSchema.ts`,
`packages/display-kit/src/rowsConfigSchema.ts`,
`packages/core/src/util/colorScale.ts`): parts with their own `show` and
`encoding` (`residues` with its `letters`, `labels` with `show` and `align`,
`branches` with `show` and `lengths`, `nodes`, `overview`, the top-level
`encoding`), `rows` and `facet`, `tracks`, one `color` channel per single-paint
mark, mark names `link` and `rect`, clade `op`, `coordinates`, per-mark
`position`, and the host's predicate semantics and ordinal spelling
(`agent-docs/reference/scales-and-guides.md` lists the three ordinal cases that
draw differently). The "Upgrading from 11" tables in `docs/layers.md` list every
11.x spelling the model lifts. What is left, by value over cost:

- **ggmsaview takes the 12.0 spellings.** `viewerSnapshot` passes every 11.x
  prop it sends (`residueColor`, `encodings`, `rowTransform`, `treeOrder`,
  `treeRoot`, `drawTree`, `showBranchLen`) to the lift, before mount and on each
  later change, so the R package draws as 11.3 did until it changes.
  - `R/msaview.R`: the `encodings`, `residue_color`, `tree_order`, `tree_root`,
    `row_transform`, `draw_tree` and `show_branch_len` arguments and their
    `convert_*` functions write the parts: `residues` (a bare scheme is
    `encoding.fill: {scale: {scheme}}`), `labels`, `branches: {show, lengths}`,
    `nodes`, the top-level `encoding`, `rows` and `facet`. The channel check,
    the column-track `kind` check (`convert_column_tracks` requires `kind`), the
    row-panel `x` check and the clade `"highlight"` default follow;
    `inst/msaviewer-props.json` lists the 12.0 props, which no longer hold
    `drawTree` and `showBranchLen`.
  - `R/layers.R`: `geom_msa_track(kind = "arc" | "strip", color =, data)` writes
    `mark = "link" | "rect"`, `encoding.color.value` and `values`;
    `geom_msa_strip` writes `mark: "rect"` and `name`; `geom_msa_features`
    writes `coordinates` and `position: "pile"`; `geom_msa_point(size =)` writes
    `encoding.size`; `geom_msa_clade(mark =)` takes `"band"` and a new `op =`;
    `scale_row_color(channel =)` writes the part members;
    `scale_residue_color(field =)` writes `residues.encoding.fill | color`, with
    `field: "letter"` for `"residue"` and no `field` for `"feature"`, the
    default, or on `color`; `coord_tree`, `filter_msa_rows`, `arrange_msa_rows`
    and `facet_msa_rows` write `rows.tree`, `rows.filter`, `rows.sort` and
    `facet`; `labels =` writes `scale.names` and `missing_label =` writes
    `legend.invalid`. A `domain` that lists a subset of values writes
    `scale.unknown: ""` where the figure wants the plain mark.
  - `R/figure.R` compares a clade's `mark` with `"band"`.
  - `js/bridge.ts` reads, by name: `panel.kind` → `panel.mark`;
    `"strip"`/`"arc"` → `"rect"`/`"link"` for panels and `track.model.kind`;
    `ResolvedStripPanel` → `ResolvedRectPanel`; clade `"highlight"` → `"band"`,
    skipping op-only clades; `model.tipLabelColors` → `labelColors`,
    `model.rowTints` → `rowColors`, `model.nodePointColors` → `nodeColors`,
    `model.rowLabelOf` → `labelOf`, `model.encodingFor('nodePoint')` →
    `nodeColorScale`, `model.featureFillEncoding` → `featureColorScale`;
    `model.turnedOnTracks` → `shownTracks`, `model.tracks` → `allTracks`;
    `model.showBranchLen` → `branchLengths`;
    `model.resolvedResidueColor.channel === 'fill'` →
    `model.resolvedResidues.fill !== undefined`, `model.dynamicColorSchemeName`
    → `resolvedResidues.fill?.dynamic`, and `model.cellFill === 'residue'` →
    `model.cellsFilledBy === 'residues'`. `model.colorScheme` keeps its name and
    now carries the scheme while the marks hold the cells.
  - Its tests compare prop names as sets (`test-layer-coverage.R`); they need to
    compare part member paths, as `embedApiParity.test.ts` here now does.
- **jbrowse-plugin-msaview takes 12.0.** The launch API in
  `src/LaunchMsaViewExtensionPoint/index.ts` imports `Encoding` and
  `ResidueColor`, which 12.0 drops, and types `residueColor`, `drawNodeBubbles`,
  `labelsAlignRight`, `showBranchLen`, `encodings` and `trackHeights`; it takes
  `residues`, `nodes`, `labels`, `branches`, the parts and `tracks` keyed by
  track id. The view lifts each 11.x key, so a saved session opens as before.
  `runLaunch.ts` and its tests read and write `self.rows` as `[name, sequence]`
  pairs (now `rowSequences`). `launchConnectedView.ts` and
  `PreLoadedMSADataPanel.tsx` write `drawNodeBubbles` (now `nodes: {show}`); the
  panel also writes `labelsAlignRight: true` and
  `residueColor: {scale: {scheme: "percent_identity_dynamic"}}`, now
  `labels: {align: "right"}` and
  `residues: {encoding: {fill: {scale: {scheme}}}}` with no `field`; and
  `LaunchMsaViewExtensionPoint/index.test.ts` writes a column track's
  `kind: 'bar'`. This repo's `website/src/lib/jbrowseLinks.ts` and
  `scripts/screenshots/f12-combined-figure.mjs` write `colorSchemeName` and
  `labelsAlignRight` into plugin sessions, and move with the plugin.
- **jbrowse-plugin-tview takes 12.0.** `src/TViewPanel/model.ts` passes
  `MSAModelF({defaults})` the 11.x `labelsAlignRight`,
  `residueColor: ResidueColorDefault` and `turnedOffTracks`, which become
  `labels: {align: "right"}`,
  `residues: {encoding: {fill: {field: "letter", scale: {scheme: "jbrowse_dna"}}}}`
  and `tracks: {"position-ruler": {show: true}, conservation: {show: false}}`;
  the three stop compiling against 12.0. The lift reads `defaults.labels.align`
  to lift a saved `labelsAlignRight: false` into `labels: {align: "left"}`, so
  the defaults name it. It imports `RowTransform` and calls
  `setRowTransform({facet, sort})`, now `setRows({sort})` and `setFacet(facet)`;
  its row panels write `kind` and `header`, now `mark` and `name`, and the
  strip's `encoding.fill`, now `encoding.color`.
  `src/TViewPanel/modifications.ts` writes `MODIFICATION_MARK` with `kind` and
  `encoding.fill`, and the Base modifications menu reads
  `resolvedResidueColor.field` and calls
  `setResidueColor({...residueColor, field})`: "Over base colors" is
  `setCellsFilledBy('residues')`, "Without base colors" is
  `setCellsFilledBy('marks')`, and the check reads
  `resolvedResidues.fill?.field === 'feature'`.
- **jbrowse-components' website specs** write `turnedOffTracks` into MsaView
  sessions; the view lifts it, and the specs take `tracks` when they next move.
- **A features track takes `filter`.** A row panel and an alignment mark filter
  their features; a column track draws every span. Additive.
- **`rows.sort` by attribute** is this viewer's own: the host's `rows.sort` is
  an explicit order of row names only.
- **The host still has to settle** `equal` beside `oneOf` (it ORs them today,
  this viewer ANDs and notes the pair), `legend.invalid` (the last commit of the
  batch, droppable if the host keeps another name), the categorical `scheme`
  names, and `{ value, name }` on a constant color.
- **`connectedDomains` sends what the alignment draws** (jbrowse-plugin-msaview,
  `src/MsaViewPanel/connectedDomains.ts`). It sends one fill per accession, from
  the first annotation, and checks `showDomains` alone; it should read
  `resolvedMarks`. Its `ConnectedDomain.kind` (`domain` or `site`) is a
  cross-plugin contract, not a snapshot member.
- **`residues.cells.show` in place of `fill.field`.** A design review proposed
  `residues: {cells: {show}}`, with `field` always `letter`: `show: true` paints
  every cell, `false` none, and `show` left out hides the cells while a feature
  mark draws a feature, the 12.0 `feature` fill. 12.0 keeps
  `fill.field: "letter" | "feature"`, an enum value the 11.x `field` lifts into
  exactly. The alternative has two costs. Its default depends on context, and a
  view cannot write it explicitly on a host whose default differs, such as
  jbrowse-plugin-tview's `letter` fill. And the common snapshot, a scheme with a
  GFF, loses the word `feature` that warns a reader the cells go to the
  features. The review also points at a better change, open in either spelling:
  hide the cells only in the rows where a mark draws a feature, so one exon on
  the reference row no longer blanks every read, and the cells of the other rows
  keep the `relativeTo` wash.
- **The column settings are one group.** `hideGaps`, `allowedGappyness`,
  `consensusInGaps` and `keepReferenceColumns` decide which alignment columns
  draw, and would read as a
  `columns: { hideGaps, gappyness, consensus, referenceColumns }` part, or the
  host's column filter. Each is a top-level key in 12.0, and
  jbrowse-plugin-tview sets two through `defaults`. Parked: the host has no
  column part to match yet.
- **`showDomains` duplicates `marks: []`.** Both stop the alignment drawing
  feature marks; `showDomains: false` also keeps the panels and tracks drawing
  and is what **Show annotations** toggles. One of them should go, likely
  `showDomains` in favor of a `show` on the marks. Parked: the toggle keeps
  `marks` while hidden, which `marks: []` would lose.
- **`turnedOffFeatures` and `showOnly` overlap 12.0 members.**
  `turnedOffFeatures` hides features by accession, as `hiddenCategories` hides
  them by a field's value, and `showOnly` focuses a subtree, as a clade's
  `op: "focus"` does. Folding them in is a lift of each into the other; parked
  until the hiding of a single feature and a reader's focus click have a
  spelling there.
- **`snapshotInput` is a property, so it travels in patches.** The lift writes
  what a snapshot wrote at its top level into the `snapshotInput` property,
  which `postProcessSnapshot` leaves out of every snapshot. A value written from
  outside is replaced, since the lift skips only the snapshots it returned
  itself. `applySnapshot`, `reset()` among its callers, still emits a
  `/snapshotInput` patch that a host's `onPatch` sees. Keeping it out of the
  tree needs the lift to hand its notes to the instance by a route other than
  the snapshot.
- **The plugin names a launch key it does not read.** The view lists a top-level
  key no property reads; a launch key the plugin consumes before the snapshot
  needs the plugin's own notice.
- **ggmsaview's arguments read one way.** `geom_msa_bar(fill=)` writes
  `encoding.color`, `geom_msa_point(color=)` names a field, and
  `geom_msa_mark(color=)` a constant (`R/layers.R`); `range = "red"` reads as a
  scheme name, and `log = TRUE` sits beside `type`. Breaking for R callers.
