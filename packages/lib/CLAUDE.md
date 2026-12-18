Background on every subsystem below:
`agent-docs/reference/viewer-architecture.md`.

- **Grep ggmsaview's `js/bridge.ts` (`~/src/gmod/ggmsaview`) before renaming an
  export.** It imports `packages/lib/src` by path, so a rename passes every
  check here and breaks ggmsaview's next build.
- **Read a retired spelling in `liftSpellings.ts` when a public name changes**
  (`showDomainLegend` to `legend.show`), and list it in `liftedSpellings`, as
  `liftResidues` and the `settingPaths` do. Property names travel in shared URLs
  and snapshots, and MST drops an unknown key without a word.
- **A spelling change rewrites every producer in the same change**: tutorials,
  screenshot specs, `packages/app/public/data`, ggmsaview. The snapshot reads
  the old spelling only in `liftSpellings`, and `unreadMembers` names it
  wherever else it arrives.
- **Run `pnpm autogen` after adding or retyping an MST property, a frozen type
  or an `MSAViewerProps` member, or editing a model doc comment.** `schema/` and
  `apidocs/` are generated from those types and comments, and
  `pnpm autogen --check` fails CI on a stale file.
- **Keep `packages/lib` defaults right for any host.** Other people's websites
  embed the library, so a change to its layout, props or slots reaches their
  pages. App-only choices (example cards, site copy) go in `packages/app`.
- **Land a new `MSAViewer` prop in Python and R in the same change**, or list it
  in `notExposed` with a reason. `embedApiParity.test.ts` checks the Python
  trait here. The R half is in ggmsaview: run `node scripts/build-js.mjs` there,
  add the argument, its `props$` line, `@param` and a layer, then
  `roxygen2::roxygenise()`; its `test-props.R` and `test-layer-coverage.R` fail
  otherwise, and nothing here fails while the R side lags.
- Read `effectiveTreeAreaWidth` and `effectiveTreeWidth`; `treeAreaWidth` and
  `treeWidth` are undefined until something sets them.
- Test for a per-column scheme with `resolvedResidues.fill.dynamic` (or
  `.color.dynamic`); a channel's `scheme` stays set while a `domain` on its
  scale wins over it.
- A new input to a cell's color goes into `msaRaster.ts`'s cache key, or the
  tiles keep the old color.
- A new property holding tree node ids gets cleared in `clearNodeState`: the ids
  are path-derived from the rerooted tree, so a reroot invalidates them.
- Portal anything `position: fixed` inside `MSACanvas`, `TreeCanvas` or
  `TrackBlocks`; their transformed containers become its containing block.
- Use long-established `@jbrowse/core` exports and inline a trivial new one.
  jbrowse-plugin-msaview resolves core against the host's older copy, so a new
  export passes here and fails there.
- Keep domain visualization (the GFF path, overlay, legend, filter dialog); it
  is a core feature.
- `model.ts` keeps its properties, views and actions inline; a function that
  never reads `self` goes in a module beside it.
- Name new public API in jbrowse-components' `LinearMarkDisplay` vocabulary:
  marks, encodings, channels, scales.
