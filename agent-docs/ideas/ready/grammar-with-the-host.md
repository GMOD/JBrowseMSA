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
`scale.unknown`, `scale.invalid`, `mark`, `x: "residue"`, `markPosition`,
`position: "pile"` and `rowLabelColor` (the "Upgrading from 11" table in
`docs/layers.md`). What is left, by value over cost:

- **ggmsaview and the plugin take the 12.0 spellings.** ggmsaview's
  `geom_msa_track(kind =)`, `labels =` on every color argument,
  `geom_msa_features(x = "position", position = "identity")`,
  `scale_row_color(channel = "tipLabel")` and its channel check in
  `R/msaview.R`, and `js/bridge.ts` reading `panel.kind` and
  `model.tipLabelColors`. The viewer lifts each old spelling on load, so the R
  package draws as before until it changes. The plugin writes none of them
  outside one test; it bumps `react-msaview` to 12.
- **A top-level snapshot key the model does not hold drops with no notice.**
  mobx-state-tree removes it before the model sees it, so a misspelled property,
  or `subFeatureRows` beside `markPosition`, draws as if left out. A notice
  needs a carrier: a frozen property `preProcessSnapshot` fills with the keys
  outside `MSAModelF().properties` and the lifted ones, `postProcessSnapshot`
  strips, and `dataWarnings` lists. About 30 lines. jbrowse-components does the
  same for a launch (`withLaunchInput.ts`, `reportUnknownKeys`).
- **A features track takes `filter`.** A `mark: "features"` row panel and an
  alignment mark filter their features; a column track draws every span.
  Additive.
- **`scheme` names one thing.** It is a categorical palette here, a ramp in the
  host (`core/util/colorSchemes.ts`), and a residue color scheme on
  `residueColor`. Categorical names in the host's `scheme` would make this
  viewer's use conform; protein3d's handoff parks the same host proposal
  (`agent-docs/handoffs/2026-11-28-color-grammar-handoff.md` there).
- **`connectedDomains` sends what the alignment draws** (jbrowse-plugin-msaview,
  `src/MsaViewPanel/connectedDomains.ts`). It sends one fill per accession, from
  the first annotation, and checks `showDomains` alone. Once the plugin takes a
  version with `marks`, it should read `resolvedMarks`: their bands on the query
  row and their `colors`.
- **The plugin names a launch key it does not read.** Unknown keys reach the
  snapshot, which drops them as above.
- **ggmsaview's arguments read one way.** `geom_msa_bar(fill=)` writes
  `encoding.color`, `geom_msa_point(color=)` names a field, and
  `geom_msa_mark(color=)` a constant (`R/layers.R`); `range = "red"` reads as a
  scheme name, and `log = TRUE` sits beside `type`. `filter_msa_rows` can take
  the predicate's bounds and `valid` once the bundle carries it. Breaking for R
  callers.

## Spellings seen in 12.0's records, not yet changed

- **A strip's cell is `encoding.fill` on a row panel and `encoding.color` on a
  column track.** One geometry, two channel names. Respell the track's as
  `fill`, as a features track already is; a lift of a few lines.
- **A panel's title is `header`, a track's `name`.** Both label the record
  beside the axis it shares. `name` on both, lifted, or `header` kept as the
  title of an axis only.
- **A column track's bare `color` is `encoding.color.value` on most marks and
  `encoding.fill.value` on a features track.** Keep it in `expandSpec`'s
  shorthand and out of the stored snapshot.
- **`x` on a features panel picks the x scale, and `encoding.x` on a bar or
  point panel is a channel.** A member such as
  `coordinates: "column" | "residue"` would leave `x` a channel everywhere.
- **The text inside a span is `encoding.text` on a record and `featureLabel` in
  `encodings`.** Low value: the two sit at different levels.
