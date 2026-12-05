---
name: grammar-with-the-host
description:
  What is still open after react-msaview 12.0 took jbrowse-components' grammar:
  the spellings jbrowse-plugin-msaview and jbrowse-plugin-tview owe, and the gaps left.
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
draw differently). 13.0 took the rest of a review against the host: a predicate
is the host's `FieldPredicate` (`range` lifts into `gte` and `lte`, `noneOf`
joins), the key's collapse is `legend: {show}`, `scrollZoom` is one enum,
`marks[].height` lives in the mark definition `{type, height}`, a column
track's bare `color` is spec shorthand alone, the snapshot's `highlightColumns`
is gone, and `kind` is a derived feature field. `packages/lib/src/liftSpellings.ts`
holds every 11.x and 12.x spelling the model lifts, and `liftedSpellings` lists
each one a load read. What is left, by value over cost:

- **Rebuild ggmsaview's bundle from the `v12.0.0` tag once it is published.**
  The R package takes the 12.0 spellings and ships the bundle it was built with.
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
- **The host settled** `equal` beside `oneOf` as both must pass (9cfccc0b45),
  `legend.invalid` as the no-value row's name (a6b98f0f13), and `name` on a
  constant color (`ColorSlots.name`). Of the categorical schemes, `set1`,
  `dark2`, `okabeito` and `tableau10` are the host's names; `hue`, the default,
  is this viewer's own.
- **`connectedDomains` sends what the alignment draws** (jbrowse-plugin-msaview,
  `src/MsaViewPanel/connectedDomains.ts`). Its contract becomes
  `{features, colors}`, with `colors.accession` and one ordinal color object
  per field a mark colors by, pinned to the colors the alignment dealt. Its
  `ConnectedDomain.kind` is the derived `kind` field `featureField` gives, which
  the plugin can import once it takes 13.0.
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
