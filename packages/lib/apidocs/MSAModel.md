---
id: msamodel
title: MSAModel
---

Note: this document is automatically generated from @jbrowse/mobx-state-tree
objects in our source code.

## Links

- [Source code](https://github.com/GMOD/JBrowseMSA/blob/main/packages/lib/src/model/msaModel.ts)
- [Embedding guide](https://gmod.org/JBrowseMSA/embedding) — how to use this
  model in React, HTML, and R
- [User guide](https://gmod.org/JBrowseMSA/guide) — a tour of the viewer

## Overview

### MSAModel - Properties

#### property: msaFormat

force the MSA data to be parsed as a specific format instead of relying on
auto-detection (which is ambiguous between e.g. fasta and a3m)

```js
msaFormat: types.maybe(
  types.enumeration < MSAFormat > ('MSAFormat', msaFormats),
)
```

#### property: residues

the residues, `{encoding: {fill, color}}`: `fill` paints each cell and `color`
each letter, each the letter through a scheme or a `domain` and `range`. With
`encoding` left out the cells take the default scheme while no feature mark
draws a feature, and the marks take them while one does. `resolvedResidues` has
each channel in effect. See docs/layers.md

```js
residues: stripDefault(types.frozen<Residues>(), defaultResidues)
```

#### property: showColumnStats

show a tooltip with the hovered column's value for a track while hovering that
track: the conservation scores, the logo's composition, an arc's partner columns

```js
showColumnStats: stripDefault(types.boolean, true)
```

### MSAModel - Actions

#### action: setMSAFormat

force a specific MSA parser, or pass undefined to auto-detect

```js
setMSAFormat: (arg?: MSAFormat | undefined) => void
```

#### action: setResidues

```js
setResidues: (residues: Residues) => void
```

#### action: setShowColumnStats

```js
setShowColumnStats: (arg: boolean) => void
```
