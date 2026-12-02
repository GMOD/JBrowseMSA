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

- **ggmsaview takes the 12.0 spellings.** The viewer lifts each 11.x spelling on
  load, so the R package draws as before until it changes.
  - `R/msaview.R`: the `encodings`, `residue_color`, `tree_order`, `tree_root`
    and `row_transform` arguments and their `convert_*` functions write the
    parts, `residues`, `rows` and `facet`; the channel check, the column-track
    `kind` check (`convert_column_tracks` requires `kind`), the row-panel `x`
    check and the clade `"highlight"` default follow;
    `inst/msaviewer-props.json` lists the 12.0 props.
  - `R/layers.R`: `geom_msa_track(kind = "arc" | "strip", color =, data)` writes
    `mark = "link" | "rect"`, `encoding.color.value` and `values`;
    `geom_msa_strip` writes `mark: "rect"` and `name`; `geom_msa_features`
    writes `coordinates` and `position: "pile"`; `geom_msa_point(size =)` writes
    `encoding.size`; `geom_msa_clade(mark =)` takes `"band"` and a new `op =`;
    `scale_row_color(channel =)` writes the part members;
    `scale_residue_color()` writes `residues.encoding.fill | color`;
    `coord_tree`, `filter_msa_rows`, `arrange_msa_rows` and `facet_msa_rows`
    write `rows.tree`, `rows.filter`, `rows.sort` and `facet`; `labels =` writes
    `scale.names` and `missing_label =` writes `legend.invalid`.
  - `R/figure.R` compares a clade's `mark` with `"band"`.
  - `js/bridge.ts`: `panel.kind` → `panel.mark`; `"strip"`/`"arc"` →
    `"rect"`/`"link"`; `ResolvedStripPanel` → `ResolvedRectPanel`; clade
    `"highlight"` → `"band"`, skipping op-only clades; `tipLabelColors` →
    `labelColors`, `rowTints` → `rowColors`, `nodePointColors` → `nodeColors`,
    `rowLabelOf` → `labelOf`, `encodingFor('nodePoint')` → `nodeColorScale`,
    `featureFillEncoding` → `featureColorScale`; `turnedOnTracks` →
    `shownTracks`, `tracks` → `allTracks`; `resolvedResidueColor.channel` →
    `resolvedResidues.fill`, `dynamicColorSchemeName` →
    `resolvedResidues.fill?.dynamic`, `cellFill` → `cellsFilledBy`.
  - Its tests compare prop names as sets (`test-layer-coverage.R`); they need to
    compare part member paths, as `embedApiParity.test.ts` here now does.
- **jbrowse-plugin-msaview takes 12.0.** It imports `Encoding` and
  `ResidueColor`, which 12.0 drops (`src/LaunchMsaViewExtensionPoint/index.ts`),
  reads `self.rows.length` (now `rowSequences`, `runLaunch.ts` and its tests),
  writes `drawNodeBubbles` and a `colorSchemeName`/`residueColor` (now
  `nodes.show` and `residues`), and one test writes a column track's
  `kind: 'bar'`.
- **jbrowse-plugin-tview and jbrowse-components' website specs** write
  `defaults.turnedOffTracks`, `ResidueColorDefault` and `turnedOffTracks`; the
  first two stop compiling against 12.0.
- **The hand-pasted `#data=` links and R blocks in `docs/tutorials`** carry 11.x
  spellings. They open through the lifts, and a figure regeneration repastes
  them; the norovirus link writes the branch-only `markPosition` and opens with
  its overlay unpiled until then.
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
- **The plugin names a launch key it does not read.** The view lists a top-level
  key no property reads; a launch key the plugin consumes before the snapshot
  needs the plugin's own notice.
- **ggmsaview's arguments read one way.** `geom_msa_bar(fill=)` writes
  `encoding.color`, `geom_msa_point(color=)` names a field, and
  `geom_msa_mark(color=)` a constant (`R/layers.R`); `range = "red"` reads as a
  scheme name, and `log = TRUE` sits beside `type`. Breaking for R callers.
