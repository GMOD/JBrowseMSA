# react-msaview (JBrowseMSA)

An interactive multiple sequence alignment viewer.

- **In:** an alignment (FASTA, Stockholm, Clustal, A3M or EMF), optionally with
  a Newick tree and GFF3 domains
- **Out:** a zoomable view of the tree beside the alignment, a shareable link,
  or an SVG figure

![Protein alignment with tree](docs/media/example-protein.svg)

## Features

- Tree and alignment rendered together, tiled to stay fast on large inputs
- Protein domain overlays from GFF3, such as InterProScan output (generate them
  with the [CLI](packages/cli/))
- Protein and nucleotide color schemes, including per-column dynamic schemes
- Conservation, property-conservation and sequence-logo tracks over the columns
- React component, UMD-in-HTML, and R htmlwidget entry points
- Shareable view state and SVG export

## Quick start (React)

```tsx
import { MSAViewer } from 'react-msaview'

export default function App() {
  // backticks (template literal) so the \n become real newlines
  return (
    <MSAViewer
      msa={`>human\nMKAANSE\n>mouse\nMKA-NSE`}
      tree="(human:0.1,mouse:0.2);"
      residues={{
        encoding: { fill: { scale: { scheme: 'clustal' } } },
      }}
    />
  )
}
```

[USAGE.md](USAGE.md#zero-config-component-recommended) has the install line,
every prop, the model API and the UMD bundle. The
[live examples](https://gmod.org/JBrowseMSA/examples) have runnable snippets.

## Quick start (R)

```r
remotes::install_github("GMOD/ggmsaview")
library(ggmsaview)
msaview(msa = "alignment.fasta", tree = "tree.nwk", residue_color = "clustal")
```

![Hemoglobin alignment with tree](docs/media/r-quickstart.svg)

[ggmsaview](https://github.com/GMOD/ggmsaview) also draws the viewer as a
ggplot2 figure, and its README covers ape, Biostrings, ggtree, treeio and Shiny.

## Protein domains

The viewer draws domain annotations, such as the GFF the [CLI](packages/cli/)
writes, as labelled boxes on the alignment:

![InterProScan domains](docs/media/example-domains.svg)

## Documentation

- [User guide](docs/user_guide.md): load data, explore, export an image
  ([live app](https://gmod.org/JBrowseMSA/demo/),
  [docs site](https://gmod.org/JBrowseMSA))
- [Tutorials](docs/tutorials/): build the files to open, from sequences to
  alignment, tree and annotations
  ([live](https://gmod.org/JBrowseMSA/tutorials))
- [Usage and embedding](USAGE.md): the React component, its props, the model API
  and the UMD bundle ([live examples](https://gmod.org/JBrowseMSA/examples),
  [model API reference](packages/lib/apidocs/MsaView.md),
  [snapshot schema](packages/lib/schema/MsaView.md))
- [Data layers](docs/layers.md): highlights, tracks, panels and mappings a
  snapshot carries for the viewer to draw
- [URL parameters](docs/urlparams.md): the `#data=` link to a view
- [CLI](packages/cli/): domain and exon GFFs (`interpro`, `interproscan`,
  `genestructure`) and headless figures (`export-svg`)
- [R](docs/r-package.md) through [ggmsaview](https://github.com/GMOD/ggmsaview),
  and [Python](packages/python/) through the `jbrowsemsa` notebook widget
- [DEVELOPING.md](DEVELOPING.md): the packages, building, testing, deploying and
  releasing

## Related projects

- [jbrowse-plugin-msaview](https://github.com/GMOD/jbrowse-plugin-msaview): a
  JBrowse 2 plugin for viewing MSAs, supported by this repo
- [ProteinBrowser](https://github.com/GMOD/proteinbrowser): a suite of protein
  analysis tools built on this viewer

Builds on [abrowse](https://github.com/ihh/abrowse) and
[phylo-react](https://www.npmjs.com/package/phylo-react).
