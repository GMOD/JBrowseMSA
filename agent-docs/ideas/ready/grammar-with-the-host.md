---
name: grammar-with-the-host
description:
  Spellings that still differ from jbrowse-components' color and filter grammar
  across react-msaview, jbrowse-plugin-msaview and ggmsaview, ranked, after the
  field predicate landed in 2026-12.
---

# Grammar with the host

A survey on 2026-12-02 compared react-msaview, jbrowse-plugin-msaview and
ggmsaview with jbrowse-components' mark display
(`plugins/marks/src/LinearMarkDisplay/configSchema.ts`,
`packages/core/src/util/colorScale.ts`). Row and mark filters now read the
host's field predicate (`packages/lib/src/fieldPredicate.ts`). The rest, by
value over cost:

- **A features panel and a features track take `filter`.** Alignment `marks`
  filter features; a `kind: 'features'` row panel and column track draw every
  feature. The panel's legend has to read the same filtered features. Additive.
- **Key labels move to `scale.names`.** react-msaview writes `legend.labels`
  (`scales.ts`); the host and jbrowse-plugin-protein3d write `scale.names`, and
  the plugin's `connectedDomains` already emits `names`. A lift in
  `preProcessSnapshot`, as `liftResidueColor` does, keeps old links. Add the
  host's `unknown` and `invalid` at the same time.
- **`scheme` names one thing.** It is a categorical palette here, a ramp in the
  host (`core/util/colorSchemes.ts`), and a residue color scheme on
  `residueColor`. Categorical names in the host's `scheme` would make this
  viewer's use conform; protein3d's handoff parks the same host proposal
  (`agent-docs/handoffs/2026-11-28-color-grammar-handoff.md` there).
- **`connectedDomains` sends what the alignment draws** (jbrowse-plugin-msaview,
  `src/MsaViewPanel/connectedDomains.ts`). It sends one fill per accession, from
  the first annotation, and checks `showDomains` alone. On react-msaview 11.0.0,
  which the plugin locks, the hides already apply through `annotationsByRow`, so
  only a `featureFill` on a field other than accession differs. Once the plugin
  takes a version with `marks`, it should read `resolvedMarks`: their bands on
  the query row and their `colors`.
- **The plugin names a launch key it does not read.** Unknown keys reach the
  snapshot, which drops them silently. A notice keeps old links opening.
- **ggmsaview's arguments read one way.** `geom_msa_bar(fill=)` writes
  `encoding.color`, `geom_msa_point(color=)` names a field, and
  `geom_msa_mark(color=)` a constant (`R/layers.R`); `range = "red"` reads as a
  scheme name, and `log = TRUE` sits beside `type`. `filter_msa_rows` can take
  the predicate's bounds and `valid` once the bundle carries it. Breaking for R
  callers.
- **Renames.** `x` beside `position` on a features panel, `kind` beside `mark`,
  `tipLabel` beside `rowLabel`, `subFeatureRows` as a boolean where panels use
  the `position` enum. Breaking, and links carry the old names; worth doing only
  in a major that cuts other spellings.
