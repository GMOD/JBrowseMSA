---
id: tree
title: Tree
---

Note: this document is automatically generated from @jbrowse/mobx-state-tree
objects in our source code.

## Links

- [Source code](https://github.com/GMOD/JBrowseMSA/blob/main/packages/lib/src/model/treeModel.ts)
- [Embedding guide](https://gmod.org/JBrowseMSA/embedding) — how to use this
  model in React, HTML, and R
- [User guide](https://gmod.org/JBrowseMSA/guide) — a tour of the viewer

## Overview

### Tree - Properties

#### property: overview

the whole tree drawn small above the tree panel, with the focused subtree boxed:
`show` draws it, and `height` is its band's height in px. A click on it focuses
the subtree under the pointer

```js
overview: types.frozen<Overview | undefined>()
```

#### property: treeAreaWidth

width of the area the tree and its labels draw in, px. Undefined fits the area
to the labels and the tree; `effectiveTreeAreaWidth` reads the width either way

```js
treeAreaWidth: types.maybe(types.number)
```

#### property: treeWidth

width of the tree within the tree area, px. Undefined gives the tree the area
less the labels; `effectiveTreeWidth` reads the width either way

```js
treeWidth: types.maybe(types.number)
```

### Tree - Getters

#### getter: overviewHeight

the tree overview band's height in px, `overview.height`, else the default

```js
overviewHeight: number
```

#### getter: overviewShown

whether the tree overview draws, `overview.show`, false where unset

```js
overviewShown: boolean
```

### Tree - Actions

#### action: setOverviewShown

draw or hide the tree overview, `overview.show`

```js
setOverviewShown: (show: boolean) => void
```

#### action: setTreeAreaWidth

set the tree area width, px, or undefined to fit it to the labels and the tree.
The tree then fills the area less the labels

```js
setTreeAreaWidth: (n: number | undefined) => void
```

#### action: setTreeWidth

set the tree width, px, or undefined to fill the tree area less the labels

```js
setTreeWidth: (n: number | undefined) => void
```
