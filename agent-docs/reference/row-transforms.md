---
name: row-transforms
description:
  Filter, sort and facet the rows through rows and facet; with a tree, the
  filter, the named rows' rotation and clade-shaped facet bands apply.
---

# Row transforms

The rows take three transforms over `rowData`, the fields a host supplied, and
over row names. The viewer reorders, drops and labels rows by those, and
computes nothing from the sequences.

## The row axis

`rows` and `facet` are top-level properties of the `MsaView` model, beside
`clades` and `rowPanels`:

```json
"rows": {
  "filter": [{ "field": "host", "oneOf": ["chicken", "duck"] }],
  "sort": ["A/duck/1", { "field": "date", "order": "descending" }],
  "tree": { "order": "ladderize", "root": "midpoint" }
},
"facet": { "field": "clade", "sort": ["2.3.4.4b"] }
```

`rows` holds what acts on the one row order every panel reads: the tree, the
labels, the strips, the features panels and the alignment. It is the host's
`rows` (jbrowse-components' `packages/display-kit/src/rowsConfigSchema.ts`),
whose `sort` lists row names and whose `tree` is the dendrogram beside the rows,
so the tree's order and root live under `rows.tree`. `facet` stays top-level, as
a facet is in Vega-Lite, and a bare field name is shorthand for `{field}`; the
model stores the object (`facetOf`). 11.x `rowTransform`, `treeOrder` and
`treeRoot` lift into these in `liftSpellings`. The displayed rows as
`[name, sequence]` pairs are the `rowSequences` getter. A panel's own
`transform`, such as `align`, moves marks inside that panel. The spelling
follows jbrowse-components' ADR-257, where the row axis holds `sort` and
`filter`, and ADR-247, where a facet on a row attribute bands the rows. `filter`
predicates are the host's Vega-Lite field predicates (`src/fieldPredicate.ts`,
after jbrowse-components' `packages/core/src/util/fieldPredicateType.ts`), all
of which a row must pass: `equal` and `oneOf`, each a test of its own, the
bounds, `valid`, and `range` with open `null` ends. A row with no value fails
every one but `valid: false`. A test that does not read is left out with a
header warning, since a hand-written link reaches it, and a member that is not a
test beside one that is is named while the tests apply, so a link written before
the predicate filters as it did. `equal` beside `oneOf` is named the same way
(`equalBesideOneOf`), since the pair is always redundant or empty. `sort` holds
two kinds of entry, told apart by type. A string names a row, and the named rows
lead in the order listed, as the host's and Vega-Lite's explicit sort order put
them (`leadRows`). An object is Vega-Lite's `{field, order}`, in natural order
(`compareGroupKeys`, the order a scale's domain takes), rows with no value last
(`sortKeys`). The keys order the rows the names leave, wherever each kind sits
in the list. A name no row carries is skipped, and a data warning names it. A
facet's `sort` lists band values first and the rest follow in natural order,
with the no-value rows last and unlabelled.

## With a tree

- **Filter** prunes the tree to the kept tips, the way `showOnly` narrows it: a
  tip that fails drops, and an internal node left with no children drops with
  it. A node left with one child stays, so `collapsed` and `rotated` ids still
  name it. Clades resolve against the whole tree, as under a focus. A filter
  keeping no row is not applied, and a data warning names it.
- **Named rows** rotate the tree towards them (`rotateTowards` in
  `treeDisplay.ts`): each node's children are stably sorted by the earliest rank
  among their tips, after `rows.tree.order` and before the `rotated` flips. The
  children holding no named row keep their order after the rest. This is the
  host's rule, where a supplied tree rotates towards `rows.sort`, and it moves
  no row out of its clade.
- **Field keys** have no effect, and a data warning says the tree sets the
  order. A hidden tree (`drawTree: false`) still sets it, because collapses,
  focus, clade marks and `branches.encoding.color` all resolve against the tree,
  and a key would put a clade's rows apart.
- **Facet** labels each band whose rows are one clade of the filtered tree, the
  test ADR-169 applies: the common ancestor of the band's tips has no other
  tips. A band that is not a clade draws nothing, and a data warning counts
  them. The facet never reorders rows under a tree. Moving rows into bands would
  mean dropping the tree drawing whenever one row sits outside its group's
  clade, and a reader who asked for a tree would lose it. An author who wants
  bands over a tree that disagrees with the field leaves the tree out.

Without a tree the rows are a flat list: filter, then the named rows first and
the keys for the rest, then group into bands, each band keeping the sorted
order.

## Band labels and the export

A band is a `bracket` clade: `facetClades` writes one record per band, `mrca`
over its tips under a tree and `range` over its first and last row without one,
and `resolvedClades` resolves them with the `clades` records. `cladeBrackets.ts`
sizes the gutter from both, the canvas draws the bars, `CladeLabels.tsx` draws
the labels on screen and `CladeLabelsSVG` in the export. The SVG export
therefore carries the bands with no code of its own. Bands abut with no gap,
because every row reader assumes one row pitch.

## The shared URL

The URL stores `rows` and `facet` as written: row names, field names and values,
no node ids and no row order. A reroot leaves them valid, so `clearNodeState`
does not touch them, and a changed `rowData` reapplies them. `setTreeRoot` and a
`setRows` that changes `rows.tree.root` clear the node state, since the ids name
nodes of the old root. `reset()` keeps `rows.tree.order`, a display preference,
and drops the rest of `rows`, which names rows of the file it leaves.
