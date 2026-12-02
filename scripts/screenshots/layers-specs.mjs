/**
 * Figures for docs/layers.md, one per layer the page documents.
 *
 * Each spec loads hosted files the tutorials already ship
 * (packages/app/public/data), and derives every column, tip name and tip count
 * from those files rather than hard-coding one: a re-run of a build script
 * moves a residue into a different column, and a `clades` record whose `tips`
 * no longer matches draws nothing at all.
 *
 * `residueMappings` has no figure here, because the layer draws nothing.
 */
import fs from 'node:fs'
import path from 'node:path'

import { repoRoot } from './lib.mjs'
import { fileSnap } from './snap.mjs'

const dataDir = path.join(repoRoot, 'packages', 'app', 'public', 'data')
const read = (...parts) => fs.readFileSync(path.join(dataDir, ...parts), 'utf8')

function readFasta(...parts) {
  const rows = {}
  let name
  for (const line of read(...parts).split('\n')) {
    if (line.startsWith('>')) {
      name = line.slice(1).trim()
      rows[name] = ''
    } else if (name) {
      rows[name] += line.trim()
    }
  }
  return rows
}

// ---------------------------------------------------------------- columnTracks

// Preproinsulin across nine vertebrates, with the three UniProt P01308 feature
// tables that the three track kinds each hold: a per-residue score, a
// per-residue category, and pairs of residues.
const insulin = readFasta('insulin.aln')
const insulinHuman = insulin.Human.replaceAll('-', '')

// Kyte-Doolittle hydropathy, shifted by 4.5 so the least hydrophobic residue is
// 0 and `max` is the full 9-unit range
const HYDROPATHY = {
  I: 4.5,
  V: 4.2,
  L: 3.8,
  F: 2.8,
  C: 2.5,
  M: 1.9,
  A: 1.8,
  G: -0.4,
  T: -0.7,
  S: -0.8,
  W: -0.9,
  Y: -1.3,
  P: -1.6,
  H: -3.2,
  E: -3.5,
  Q: -3.5,
  D: -3.5,
  N: -3.5,
  K: -3.9,
  R: -4.5,
}

// P01308: signal peptide 1-24, B chain 25-54, C peptide 57-87, A chain 90-110.
// The two pairs left over, 55-56 and 88-89, are the dibasic sites the
// convertases cut.
const CHAINS = [
  { from: 1, to: 24, char: 'S', color: '#bdbdbd' },
  { from: 25, to: 54, char: 'B', color: '#4e79a7' },
  { from: 57, to: 87, char: 'C', color: '#e8e8e8' },
  { from: 90, to: 110, char: 'A', color: '#e15759' },
]
const chainOf = residue =>
  CHAINS.find(c => residue >= c.from && residue <= c.to)?.char ?? '.'

const insulinTracks = [
  {
    id: 'hydropathy',
    name: 'Hydropathy',
    mark: 'bar',
    values: [...insulinHuman].map(aa => (HYDROPATHY[aa] ?? 0) + 4.5),
    encoding: { y: { scale: { domainMax: 9 } } },
    color: '#6a51a3',
    row: 'Human',
    height: 55,
  },
  {
    id: 'chain',
    name: 'Chain',
    mark: 'text',
    values: [...insulinHuman].map((_, i) => chainOf(i + 1)).join(''),
    encoding: {
      color: {
        scale: {
          domain: [...CHAINS.map(c => c.char), '.'],
          range: [...CHAINS.map(c => c.color), '#fafafa'],
        },
      },
    },
    row: 'Human',
  },
  {
    // The three disulfide bonds of P01308, on the human row's residues. B7-A7
    // and B19-A20 hold the mature hormone together across the C peptide that
    // processing cuts out; A6-A11 closes a loop inside the A chain.
    id: 'disulfides',
    name: 'Disulfide bonds',
    mark: 'link',
    arcs: [
      { start: 31, end: 96 },
      { start: 43, end: 109 },
      { start: 95, end: 100 },
    ],
    color: '#b8860b',
    row: 'Human',
    height: 70,
  },
]

// ------------------------------------------------------------------ highlights

// p53 across fifteen vertebrates: the two UniProt domain bands the build script
// ships, the six IARC hotspot residues, and the rows outside Mammalia.
const p53Layers = JSON.parse(read('p53', 'p53-layers.json'))
const HOTSPOTS = [175, 245, 248, 249, 273, 282]
const NON_MAMMALS = ['Chicken', 'Turtle', 'Anole', 'Frog', 'Zebrafish']

// 248 and 249 are one column apart and a label draws to the right of its band,
// so only the right-hand one of the pair is labeled
const hotspotBands = HOTSPOTS.map(residue => ({
  row: 'Human',
  start: residue,
  end: residue,
  label:
    residue === 248 ? undefined : residue === 249 ? '248/249' : `${residue}`,
  color: 'rgba(192,57,43,0.45)',
}))

const p53Highlights = [
  ...p53Layers.highlights,
  ...hotspotBands,
  { rows: NON_MAMMALS, label: 'non-mammals', color: 'rgba(78,121,167,0.22)' },
]

// ------------------------------------------- clades, colors and row panels

// Leaf names per subtree. The tem tree carries no quoted labels, no comments
// and no internal-node names, so a scanner over `(,);` reads it.
function parseNewick(text) {
  const s = text.trim()
  let at = 0
  const label = () => {
    const start = at
    while (at < s.length && !'(),;'.includes(s[at])) {
      at += 1
    }
    return s.slice(start, at).split(':')[0].trim()
  }
  const node = () => {
    if (s[at] !== '(') {
      return { children: [], leaves: [label()] }
    }
    at += 1
    const children = []
    for (;;) {
      children.push(node())
      if (s[at] === ',') {
        at += 1
      } else if (s[at] === ')') {
        at += 1
        break
      } else {
        throw new Error(`unparsed newick at ${at}`)
      }
    }
    label()
    return { children, leaves: children.flatMap(c => c.leaves) }
  }
  return node()
}

// 46 named TEM beta-lactamase alleles with NCBI's phenotype and subclass per
// allele and the residue each carries at eight Ambler positions.
const temRowData = JSON.parse(read('tem', 'tem-rowdata.json'))
const temTree = parseNewick(read('tem', 'tem.nwk'))

// The clades whose alleles all carry one subclass, largest first and each
// disjoint from the ones before it. The two largest are both CEPHALOSPORIN.
const pureSubclassClades = (() => {
  const nodes = []
  const walk = node => {
    if (node.children.length > 0) {
      nodes.push(node)
      node.children.forEach(walk)
    }
  }
  walk(temTree)
  const pure = nodes
    .filter(n => new Set(n.leaves.map(l => temRowData[l].subclass)).size === 1)
    .toSorted((a, b) => b.leaves.length - a.leaves.length)
  const taken = new Set()
  return pure.filter(n => {
    if (n.leaves.some(l => taken.has(l))) {
      return false
    }
    n.leaves.forEach(l => taken.add(l))
    return true
  })
})()

// `mrca` takes two tips whose most recent common ancestor is the clade. The
// first and the last leaf of a subtree sit in different children of its root,
// so the pair resolves to that root whatever the tree's shape.
const cladeRecord = (clade, extra) => ({
  mrca: [clade.leaves[0], clade.leaves.at(-1)],
  tips: clade.leaves.length,
  ...extra,
})
const [markedClade, collapsedClade] = pureSubclassClades

const PHENOTYPE_COLORS = {
  scale: {
    domain: [
      'broad-spectrum',
      'extended-spectrum',
      'inhibitor-resistant broad-spectrum',
      'inhibitor-resistant extended-spectrum',
    ],
    range: ['#4e79a7', '#e15759', '#59a14f', '#b07aa1'],
  },
}
const temAmblerPositions = Object.keys(temRowData['TEM-1'])
  .filter(field => field.startsWith('Ambler '))
  .map(field => field.slice(7))

// one color per residue letter, shared by the eight position strips, so the
// matrix carries one key
const LETTER_PALETTE = [
  '#4e79a7',
  '#f28e2b',
  '#e15759',
  '#76b7b2',
  '#59a14f',
  '#edc948',
  '#b07aa1',
  '#ff9da7',
  '#9c755f',
  '#bab0ac',
  '#86bcb6',
  '#d37295',
  '#a0cbe8',
  '#8cd17d',
]
const temLetters = [
  ...new Set(
    Object.values(temRowData).flatMap(record =>
      temAmblerPositions.map(p => record[`Ambler ${p}`]),
    ),
  ),
].toSorted((a, b) => a.localeCompare(b))
const RESIDUE_COLORS = {
  scale: {
    domain: temLetters,
    range: temLetters.map((_, i) => LETTER_PALETTE[i % LETTER_PALETTE.length]),
  },
}

const temMatrix = [
  {
    mark: 'rect',
    encoding: { color: { field: 'phenotype', ...PHENOTYPE_COLORS } },
    width: 14,
  },
  ...temAmblerPositions.map(p => ({
    mark: 'rect',
    encoding: {
      color: {
        field: `Ambler ${p}`,
        ...RESIDUE_COLORS,
        legend: { title: 'residue' },
      },
    },
    width: 12,
    name: p,
  })),
]

const TEM_FILES = {
  msaFilehandle: { uri: 'data/tem/tem.afa' },
  treeFilehandle: { uri: 'data/tem/tem.nwk' },
  treeMetadataFilehandle: { uri: 'data/tem/tem-rowdata.json' },
}
const temBase = {
  treeAreaWidth: 260,
  colWidth: 3,
  rowHeight: 14,
  residues: {
    encoding: {
      fill: { field: 'feature', scale: { scheme: 'clustalx_protein_dynamic' } },
    },
  },
  tracks: { 'property-conservation': { show: false } },
  ...TEM_FILES,
}

// ------------------------------------------------------- the feature encoding

const KINASE_FILES = {
  msaFilehandle: { uri: 'data/kinase.aln' },
  treeFilehandle: { uri: 'data/kinase.nh' },
  gffFilehandle: { uri: 'data/kinase-domains.gff' },
}

// ----------------------------------------------------------------------- marks

// Four reads against a reference, each carrying a 5mC call at every CpG it
// reads: r2 has a substitution, r3 a two-base insertion the other rows hold as
// gaps, and r4 loses the second CpG to a C>T and has a one-base deletion. The
// sequences and the calls are synthetic.
const marksSnapshot = {
  data: {
    msa: '>ref\nTTACGGATCAGTCCGATT--AGCATCGTTACA\n>r1\nTTACGGATCAGTCCGATT--AGCATCGTTACA\n>r2\nTTACGGATTAGTCCGATT--AGCATCGTTACA\n>r3\nTTACGGATCAGTCCGATTGTAGCATCGTTACA\n>r4\nTTACGGATCAGTCTGATT--AGCATCGT-ACA',
  },
  relativeTo: 'ref',
  residues: {
    encoding: { fill: { field: 'letter', scale: { scheme: 'jbrowse_dna' } } },
  },
  features: [
    { row: 'ref', start: 5, end: 22, name: 'exon 1', type: 'exon' },
    ...[
      ['r1', 4, 96],
      ['r1', 14, 91],
      ['r1', 24, 9],
      ['r2', 4, 88],
      ['r2', 14, 83],
      ['r2', 24, 14],
      ['r3', 4, 97],
      ['r3', 14, 79],
      ['r3', 26, 6],
      ['r4', 4, 92],
      ['r4', 24, 11],
    ].map(([row, residue, probability]) => ({
      row,
      start: residue,
      end: residue,
      type: '5mC',
      probability,
    })),
  ],
  marks: [
    {
      mark: 'features',
      filter: [{ field: 'type', oneOf: ['5mC'] }],
      height: { band: 1 },
      encoding: {
        color: {
          field: 'probability',
          scale: {
            type: 'linear',
            domainMin: 0,
            domainMax: 100,
            range: ['#0000ff', '#ff0000'],
          },
          legend: { title: '5mC %' },
        },
      },
    },
    {
      mark: 'features',
      filter: [{ field: 'type', oneOf: ['exon'] }],
      height: 3,
      encoding: { color: { value: '#333333' } },
    },
  ],
}

// ---------------------------------------------------------- the features panel

const TRP_FILES = {
  treeFilehandle: { uri: 'data/neighborhoods/trpB.nwk' },
  gffFilehandle: { uri: 'data/neighborhoods/trp-neighborhoods.gff' },
}
// the four values the role attribute takes across trp-neighborhoods.gff
const ROLE_COLORS = {
  scale: {
    domain: ['trp', 'regulator', 'pseudogene', 'other'],
    range: ['#4e79a7', '#e15759', '#f28e2b', '#d9d9d9'],
  },
}
const trpPanel = extra => ({
  mark: 'features',
  coordinates: 'sequence',
  width: 1080,
  name: 'trp neighborhood',
  encoding: {
    color: { field: 'role', ...ROLE_COLORS },
    text: { field: 'Name' },
  },
  transform: [{ type: 'align', on: 'trpB' }],
  ...extra,
})
const trpBase = { treeAreaWidth: 240, ...TRP_FILES }
// Both trp figures are almost entirely text: 176 gene labels plus the tip
// names, at deviceScaleFactor 2. Headless Chrome rasterizes a glyph one of two
// ways run to run, and across that many glyphs the two renders differ by up to
// 0.9% of pixels with nothing about the figure changed, which is past the 0.5%
// the diff gate allows. `--check` measured 0.861% here. Editing either spec
// therefore needs `--force` to commit the new capture.
const TEXT_JITTER = 0.02

export const specs = [
  {
    name: 'layers-columntracks',
    // the three track kinds over one small alignment: a bar per residue, a
    // character per residue, and three pairs of residues
    viewportWidth: 1600,
    viewportHeight: 490,
    url: fileSnap({
      height: 380,
      treeAreaWidth: 150,
      // colWidth has to clear rowHeight / 2 for the viewer to draw letters, so
      // the residues stay readable beside the per-residue tracks
      colWidth: 12,
      rowHeight: 18,
      residues: {
        encoding: {
          fill: {
            field: 'feature',
            scale: { scheme: 'clustalx_protein_dynamic' },
          },
        },
      },
      tracks: {
        conservation: { show: false },
        'property-conservation': { show: false },
      },
      columnTracks: insulinTracks,
      msaFilehandle: { uri: 'data/insulin.aln' },
      treeFilehandle: { uri: 'data/insulin.nh' },
    }),
    settle: 2500,
    clip: 'viewer',
  },
  {
    name: 'layers-highlights',
    // the three shapes a highlight takes: a residue range with a label, a
    // single residue, and a set of whole rows
    viewportWidth: 1400,
    viewportHeight: 450,
    url: fileSnap({
      height: 340,
      treeAreaWidth: 140,
      colWidth: 2.4,
      rowHeight: 18,
      relativeTo: 'Human',
      residues: {
        encoding: {
          fill: {
            field: 'feature',
            scale: { scheme: 'clustalx_protein_dynamic' },
          },
        },
      },
      tracks: { 'property-conservation': { show: false } },
      highlights: p53Highlights,
      msaFilehandle: { uri: 'data/p53/p53-vertebrates.afa' },
      treeFilehandle: { uri: 'data/p53/p53-vertebrates.nh' },
    }),
    // 478 columns against a reference row is the slowest capture here to reach
    // a painted tree and alignment; at 2500 both canvases came out blank with
    // the conservation track and the bands already drawn, which
    // assertViewerRendered passes
    settle: 6000,
    clip: 'viewer',
  },
  {
    name: 'layers-encodings',
    // labels.encoding.color and branches.encoding.color over the phenotype
    // field, rows.color over subclass with a map naming one of its two values
    viewportWidth: 1400,
    viewportHeight: 850,
    url: fileSnap({
      ...temBase,
      height: 760,
      labels: {
        encoding: { color: { field: 'phenotype', ...PHENOTYPE_COLORS } },
      },
      branches: {
        encoding: { color: { field: 'phenotype', ...PHENOTYPE_COLORS } },
      },
      rows: {
        color: {
          field: 'subclass',
          scale: { domain: ['CEPHALOSPORIN'], range: ['#e15759'], unknown: '' },
        },
      },
    }),
    settle: 3000,
    clip: 'viewer',
  },
  {
    name: 'layers-clades',
    // three of the four marks at once: a rectangle and a labeled bracket over
    // the largest cephalosporin clade, and the next one folded to a triangle
    viewportWidth: 1400,
    viewportHeight: 790,
    url: fileSnap({
      ...temBase,
      // six rows fewer than the other tem figures, since one clade is folded
      height: 700,
      labels: {
        encoding: { color: { field: 'phenotype', ...PHENOTYPE_COLORS } },
      },
      clades: [
        cladeRecord(markedClade, { mark: 'band', color: '#fff3c4' }),
        cladeRecord(markedClade, {
          mark: 'bracket',
          color: '#b45309',
          label: `cephalosporin, ${markedClade.leaves.length}`,
        }),
        cladeRecord(collapsedClade, { op: 'collapse' }),
      ],
    }),
    settle: 3000,
    clip: 'viewer',
  },
  {
    name: 'layers-rowpanels',
    // nine strips between the tree and the alignment: the phenotype, then the
    // residue each allele carries at the eight Ambler positions
    viewportWidth: 1500,
    viewportHeight: 920,
    url: fileSnap({
      ...temBase,
      // the rotated strip headers take a band the other tem figures do not
      height: 830,
      labels: {
        encoding: { color: { field: 'phenotype', ...PHENOTYPE_COLORS } },
      },
      rowPanels: temMatrix,
    }),
    settle: 3000,
    clip: 'viewer',
  },
  {
    name: 'layers-marks',
    // the marks section's snapshot: two marks over base colors and the
    // relativeTo wash, one filling the 5mC calls and one drawing the exon
    viewportWidth: 1000,
    viewportHeight: 240,
    url: fileSnap({
      ...marksSnapshot,
      height: 140,
      colWidth: 20,
      rowHeight: 22,
      treeAreaWidth: 90,
      tracks: { conservation: { show: false } },
    }),
    settle: 1500,
    clip: 'viewer',
  },
  {
    name: 'layers-featurechannels',
    // the top-level encoding.color and encoding.text over the description
    // attribute of the domain GFF, so each box takes its color and its text from the same field
    viewportWidth: 1400,
    viewportHeight: 440,
    url: fileSnap({
      height: 340,
      treeAreaWidth: 215,
      colWidth: 1.8,
      rowHeight: 24,
      residues: {
        encoding: {
          fill: {
            field: 'feature',
            scale: { scheme: 'clustalx_protein_dynamic' },
          },
        },
      },
      tracks: { 'property-conservation': { show: false } },
      encoding: {
        color: { field: 'description', scale: { scheme: 'set1' } },
        text: { field: 'description' },
      },
      ...KINASE_FILES,
    }),
    settle: 2500,
    clip: 'viewer',
  },
  {
    name: 'layers-featurespanel',
    // a tree, a GFF and one features panel, with no alignment at all: each
    // genome's genes in its own residue positions, aligned on trpB
    viewportWidth: 1500,
    viewportHeight: 520,
    url: fileSnap({
      ...trpBase,
      height: 430,
      rowHeight: 26,
      rowPanels: [trpPanel()],
    }),
    settle: 2500,
    diffThreshold: TEXT_JITTER,
    clip: 'viewer',
  },
  {
    name: 'layers-strandpile',
    // the same panel with the forward genes stacked above a line and the
    // reverse below it
    viewportWidth: 1500,
    viewportHeight: 620,
    url: fileSnap({
      ...trpBase,
      height: 530,
      rowHeight: 34,
      rowPanels: [trpPanel({ position: 'strandpile' })],
    }),
    settle: 2500,
    diffThreshold: TEXT_JITTER,
    clip: 'viewer',
  },
]

// The Shorthand, rowData, residues, selection and features sections
// of docs/layers.md link these states in the app and show no figure, so
// generate.mjs never captures them and only genGuideLinks reads the list.
export const linkSpecs = [
  {
    name: 'layers-shorthand',
    // the Shorthand section's example as written, with the p53 files the app
    // serves in place of their gmod.org URLs
    url: fileSnap({
      msa: 'data/p53/p53-vertebrates.afa',
      tree: 'data/p53/p53-vertebrates.nh',
      query: 'Human',
      highlights: ['102-292 DNA-binding', 175, 248, 273],
      region: '170-290',
      columnTracks: [
        {
          name: 'ClinVar',
          color: '#c0392b',
          encoding: { y: { scale: { domainMax: 8 } } },
          start: 104,
          values: [2, 1, 0, 0, 2, 4],
        },
      ],
    }),
  },
  {
    name: 'layers-relative-to',
    // the relativeTo section's inline snapshot
    url: fileSnap({
      data: { msa: '>human\nMKAANSE\n>mouse\nMKA-NSE\n>chicken\nMKSANSE' },
      relativeTo: 'human',
    }),
  },
  {
    name: 'layers-row-coordinates',
    // the rowCoordinates section's inline snapshot: a reference row numbered
    // from base 146,993,531 of chrX, and a read with a three-base insertion
    url: fileSnap({
      data: {
        msa: '>reference\nACGTACGTACGT---ACGTACGTACGTACGTACGT\n>read\nACGTACGTACGTTTTACGTACGTACGTACGTACGT',
      },
      relativeTo: 'reference',
      rowCoordinates: [{ row: 'reference', name: 'chrX', start: 146993531 }],
      tracks: { 'position-ruler': { show: true } },
    }),
  },
  {
    name: 'layers-rowdata',
    // the rowData section's inline snapshot: two rows and the JSON string
    // data.treeMetadata holds
    url: fileSnap({
      data: {
        msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
        treeMetadata: JSON.stringify({
          duck: { clade: '2.3.4.4b' },
          chicken: { clade: '2.3.2.1c' },
        }),
      },
    }),
  },
  {
    name: 'layers-rows',
    // the rows and facet section's inline snapshot: four rows filtered by
    // year, sorted by it and banded by host
    url: fileSnap({
      data: {
        msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE\n>goose\nMKAANSE\n>swan\nMKAGNSE',
        treeMetadata: JSON.stringify({
          duck: { host: 'wild', year: 2021 },
          chicken: { host: 'poultry', year: 2015 },
          goose: { host: 'poultry', year: 2022 },
          swan: { host: 'wild', year: 2009 },
        }),
      },
      rows: {
        filter: [{ field: 'year', range: [2010, null] }],
        sort: [{ field: 'year', order: 'descending' }],
      },
      facet: { field: 'host', sort: ['wild'] },
    }),
  },
  {
    name: 'layers-residuecolor',
    // the residues section's inline snapshot
    url: fileSnap({
      data: { msa: '>human\nMKAANSE\n>mouse\nMKA-NSE' },
      residues: {
        encoding: {
          fill: {
            field: 'feature',
            scale: {
              domain: ['K', 'R', 'D', 'E'],
              range: ['#1f77b4', '#1f77b4', '#d62728', '#d62728'],
            },
          },
        },
      },
    }),
  },
  {
    name: 'layers-features',
    // the features section's inline snapshot
    url: fileSnap({
      data: { msa: '>human\nMKAANSEMKAANSE\n>mouse\nMKA-NSEMKA-NSE' },
      features: [
        { row: 'human', start: 2, end: 7, name: 'SH3', source: 'pfam' },
        { row: 'mouse', start: 3, end: 9, name: 'SH2', source: 'smart' },
      ],
      encoding: { color: { field: 'source' } },
    }),
  },
  {
    name: 'layers-selection',
    // the selection section's inline snapshot
    url: fileSnap({
      data: { msa: '>human\nMKAANSE\n>mouse\nMKA-NSE\n>chicken\nMKSANSE' },
      selection: { start: 2, end: 5, rows: ['human', 'mouse'] },
    }),
  },
]
