---
name: grammar-with-the-host
description:
  Spellings that still differ from jbrowse-components' color and filter grammar
  across react-msaview, jbrowse-plugin-msaview and ggmsaview after 12.0, ranked.
---

# Grammar with the host

A survey on 2026-12-02 compared react-msaview, jbrowse-plugin-msaview and
ggmsaview with jbrowse-components' mark display
(`plugins/marks/src/LinearMarkDisplay/configSchema.ts`,
`packages/core/src/util/colorScale.ts`). 12.0 took `scale.names`,
`scale.unknown`, `scale.invalid`, `mark`, `coordinates`, `marks[].position`,
`position: "pile"`, the parts `labels`, `rows.color`, `branches`, `nodes` and
the top-level `encoding` in place of the `encodings` array, a strip track's
`encoding.fill`, a row panel's `name`, a column track's `color` as link
shorthand only, and notices for unread members and top-level keys (the
"Upgrading from 11" tables in `docs/layers.md`). What is left, by value over
cost:

- **ggmsaview and the plugin take the 12.0 spellings.**
  - ggmsaview's R arguments: `geom_msa_track(kind =)`, `labels =` on every color
    argument, `geom_msa_features(x = "position", position = "identity")`,
    `scale_row_color(channel = "tipLabel")` (now a member of `labels`, `rows`,
    `branches`, `nodes` or `encoding`) and the channel check in `R/msaview.R`,
    `header =` on `geom_msa_strip`, `geom_msa_bar` and `geom_msa_features`,
    `color =` on `geom_msa_track`, which writes the track's bare `color`,
    `geom_msa_track(kind = "arc" | "strip")` (now `mark = "link" | "rect"`),
    `geom_msa_strip`'s `"strip"` panel (now `"rect"`), and
    `geom_msa_clade(mark =)`, whose `"highlight"` is `"band"` and whose
    `"collapse"`, `"focus"` and `"rotate"` move to `op =`.
  - ggmsaview's `convert_column_tracks` requires `kind`, while this repo's R
    snippets now write `mark =` and `encoding = list(color = list(value =))`.
  - ggmsaview's `js/bridge.ts` reads `panel.kind` and `model.tipLabelColors`
    (now `mark` and `labelColors`), compares `track.model.kind` and a row
    panel's mark with `"arc"` and `"strip"` (now `"link"` and `"rect"`), imports
    `ResolvedStripPanel` (now `ResolvedRectPanel`), and compares a resolved
    clade's `mark` with `"highlight"` (now `"band"`; an op-only clade resolves
    with no `mark`).
  - The viewer lifts each old spelling on load, so the R package draws as before
    until it changes.
  - The plugin writes none of them outside `kind: 'bar'` in
    `src/LaunchMsaViewExtensionPoint/index.test.ts`; it bumps `react-msaview`
    to 12.
- **A features track takes `filter`.** A `mark: "features"` row panel and an
  alignment mark filter their features; a column track draws every span.
  Additive.
- **`scheme` names one thing.** It is a categorical palette here, a ramp in the
  host (`core/util/colorSchemes.ts`), and a residue color scheme on
  `residues.encoding`. Categorical names in the host's `scheme` would make this
  viewer's use conform; protein3d's handoff parks the same host proposal
  (`agent-docs/handoffs/2026-11-28-color-grammar-handoff.md` there).
- **`connectedDomains` sends what the alignment draws** (jbrowse-plugin-msaview,
  `src/MsaViewPanel/connectedDomains.ts`). It sends one fill per accession, from
  the first annotation, and checks `showDomains` alone. Once the plugin takes a
  version with `marks`, it should read `resolvedMarks`: their bands on the query
  row and their `colors`.
- **The plugin names a launch key it does not read.** The view now lists a
  top-level key no property reads; a launch key the plugin consumes before the
  snapshot needs the plugin's own notice.
- **ggmsaview's arguments read one way.** `geom_msa_bar(fill=)` writes
  `encoding.color`, `geom_msa_point(color=)` names a field, and
  `geom_msa_mark(color=)` a constant (`R/layers.R`); `range = "red"` reads as a
  scheme name, and `log = TRUE` sits beside `type`. `filter_msa_rows` can take
  the predicate's bounds and `valid` once the bundle carries it. Breaking for R
  callers.

## Left as they are

- **`x` on a features panel picks the x scale, and `encoding.x` on a bar or
  point panel is a channel.** Left in 12.0 by decision.
- **The plugin's `ConnectedDomain.kind`** (`domain` or `site`) is a cross-plugin
  contract, not a snapshot member.
