/**
 * Figures for docs/tutorials/tem_alleles.md: 46 named TEM beta-lactamase
 * alleles from NCBI's Reference Gene Catalog, with the phenotype the catalog
 * records and the residue each allele carries at the Ambler positions behind
 * extended-spectrum and inhibitor-resistant resistance.
 *
 * The spec reads the alignment and the row table the build script wrote
 * (packages/app/public/data/tem), so the columns the callouts and the
 * highlights land on come from the files rather than from this file.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { alignedRows, domainRange, fileSnap, residueColumns } from '../snap.mjs'

const dataDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../packages/app/public/data/tem',
)
const read = name => fs.readFileSync(path.join(dataDir, name), 'utf8')

const REFERENCE = 'TEM-1'

const aligned = alignedRows(read('tem.afa'))

const rowData = JSON.parse(read('tem-rowdata.json'))
const positions = Object.keys(rowData[REFERENCE])
  .filter(field => field.startsWith('Ambler '))
  .map(field => Number(field.slice(7)))

// Ambler numbering over the 286-residue TEM-1 sequence: it starts at 3 and
// skips 239 and 253, the same arithmetic the build script prints
const ambler = index => {
  let position = index + 2
  if (position >= 239) {
    position += 1
  }
  if (position >= 253) {
    position += 1
  }
  return position
}

// Ambler position -> 0-based alignment column, through the reference row
const amblerColumn = Object.fromEntries(
  residueColumns(aligned[REFERENCE]).map((column, i) => [
    ambler(i + 1),
    column,
  ]),
)

const ESBL = [104, 164, 238, 240]
const INHIBITOR = [69, 244, 276]
const CONTROL = positions.find(p => !ESBL.includes(p) && !INHIBITOR.includes(p))

const FILES = {
  msaFilehandle: { uri: 'data/tem/tem.afa' },
  treeFilehandle: { uri: 'data/tem/tem.nwk' },
}
const TABLE = { treeMetadataFilehandle: { uri: 'data/tem/tem-rowdata.json' } }

// dark enough to read on the light-blue wash behind the TEM-1 reference row,
// and apart under deuteranopia and protanopia
const PHENOTYPE_COLORS = domainRange({
  'broad-spectrum': '#1e3a8a',
  'extended-spectrum': '#be185d',
  'inhibitor-resistant broad-spectrum': '#166534',
  'inhibitor-resistant extended-spectrum': '#9333ea',
})

// one color per residue letter, shared by the eight position strips, so a
// letter keeps its color across the matrix and the strips list one legend.
// These are lighter than the phenotype colors, so a residue cell never reads
// as the phenotype strip beside it.
const PALETTE = [
  '#f28e2b',
  '#edc948',
  '#76b7b2',
  '#ff9da7',
  '#9c755f',
  '#bab0ac',
  '#d37295',
  '#a0cbe8',
  '#8cd17d',
  '#ffbe7d',
  '#b6992d',
  '#499894',
  '#d4a6c8',
  '#79706e',
]
const letters = [
  ...new Set(
    Object.values(rowData).flatMap(record =>
      positions.map(p => record[`Ambler ${p}`]),
    ),
  ),
].toSorted((a, b) => a.localeCompare(b))
const RESIDUE_COLORS = {
  scale: {
    domain: letters,
    range: letters.map((_, i) => PALETTE[i % PALETTE.length]),
  },
}

const PHENOTYPE = { field: 'phenotype', ...PHENOTYPE_COLORS }
const LABELS = { encoding: { color: PHENOTYPE } }

const phenotypeStrip = {
  mark: 'rect',
  encoding: { color: PHENOTYPE },
  width: 14,
  name: 'phenotype',
}
const positionStrips = positions.map(p => ({
  mark: 'rect',
  encoding: {
    color: {
      field: `Ambler ${p}`,
      ...RESIDUE_COLORS,
      legend: { title: 'residue' },
    },
  },
  width: 12,
  // the header band is as tall as the minimap, so a header longer than the
  // Ambler number is cut off in it
  name: String(p),
}))
const MATRIX = [phenotypeStrip, ...positionStrips]

// a bracket labels each one-column position in the strip above the rows, where
// a band 4.2px wide is lost among the residue colors of the overview
const HIGHLIGHTS = [...ESBL, ...INHIBITOR, CONTROL].map(p => ({
  start: amblerColumn[p] + 1,
  end: amblerColumn[p] + 1,
  label: `Ambler ${p}`,
  color: p === CONTROL ? '#787878' : '#e15759',
  mark: 'bracket',
}))

// 46 rows at 16px beside a tree wide enough for the allele names, and tall
// enough that the rows end above the frame's bottom edge, where the callouts go
const WIDE = {
  height: 920,
  tracks: { 'property-conservation': { show: false } },
  treeAreaWidth: 200,
  colWidth: 4.2,
  rowHeight: 16,
  residues: {
    encoding: {
      fill: { scale: { scheme: 'clustalx_protein_dynamic' } },
    },
  },
  ...FILES,
}
// A close-up starts a few columns to the left of its position, so the frame
// carries some context, and stops short of the right edge of the alignment,
// where the columns run out and the frame fills with white.
const VISIBLE_COLUMNS = 58
// The pinned reference row adds a track, so a close-up grows by two rows to keep
// the callouts under the alignment in frame.
const closeUp = (position, colWidth = 22) => ({
  ...WIDE,
  height: WIDE.height + 2 * WIDE.rowHeight,
  colWidth,
  scrollX:
    -Math.min(
      amblerColumn[position] - 6,
      aligned[REFERENCE].length - VISIBLE_COLUMNS,
    ) * colWidth,
  relativeTo: REFERENCE,
})

export const specs = [
  {
    name: 'tem_alleles-alignment',
    // the alignment and the tree on their own: 46 alleles of one protein
    viewportWidth: 1600,
    viewportHeight: 1060,
    url: fileSnap(WIDE),
    settle: 2500,
    clip: 'viewer',
    annotations: [
      {
        type: 'text',
        text: `${Object.keys(aligned).length} alleles, ${aligned[REFERENCE].length} columns`,
        fontSize: 16,
        anchor: { col: 0, alignX: 'left', alignY: 'bottom', dy: 40 },
      },
    ],
  },
  {
    name: 'tem_alleles-tip-labels',
    // the row table loaded and labels.encoding.color reading its phenotype
    // field, which colors each allele name by what the catalog records
    viewportWidth: 1600,
    viewportHeight: 1060,
    url: fileSnap({
      ...WIDE,
      ...TABLE,
      labels: LABELS,
    }),
    settle: 2500,
    clip: 'viewer',
  },
  {
    name: 'tem_alleles-ambler',
    // the column ruler over the TEM-1 row, where Ambler numbering skips 239
    // and 253
    viewportWidth: 1600,
    viewportHeight: 1150,
    url: fileSnap({
      ...closeUp(238),
      height: closeUp(238).height + 50,
      tracks: {
        'property-conservation': { show: false },
        conservation: { show: false },
        'position-ruler': { show: true },
      },
    }),
    settle: 2500,
    clip: 'viewer',
    annotations: [
      ...[
        [238, 240, 30],
        [252, 254, 80],
      ].flatMap(([before, after, dy]) => [
        {
          type: 'box',
          anchor: { col: amblerColumn[before], colEnd: amblerColumn[after] },
          pad: 1,
        },
        {
          type: 'text',
          text: `column ${amblerColumn[before] + 1} is Ambler ${before}, column ${amblerColumn[after] + 1} is Ambler ${after}`,
          fontSize: 16,
          anchor: {
            col: amblerColumn[before],
            alignX: 'left',
            alignY: 'bottom',
            dy,
          },
        },
      ]),
    ],
  },
  {
    name: 'tem_alleles-strips',
    // the phenotype strip and one strip per Ambler position, between the tree
    // and the alignment
    viewportWidth: 1600,
    viewportHeight: 1060,
    url: fileSnap({
      ...WIDE,
      ...TABLE,
      labels: LABELS,
      rowPanels: MATRIX,
    }),
    settle: 3000,
    clip: 'viewer',
    annotations: [
      {
        type: 'text',
        text: `Ambler ${ESBL.join(', ')} then ${INHIBITOR.join(', ')} then ${CONTROL}`,
        fontSize: 15,
        maxWidth: 420,
        anchor: { col: 0, alignX: 'left', alignY: 'bottom', dy: 40 },
      },
    ],
  },
  {
    name: 'tem_alleles-highlights',
    // the same eight positions as bands over the alignment columns
    viewportWidth: 1600,
    viewportHeight: 1060,
    url: fileSnap({
      ...WIDE,
      ...TABLE,
      labels: LABELS,
      highlights: HIGHLIGHTS,
      // the collapsed key leaves the rightmost highlight labels readable
      legend: { show: false },
    }),
    settle: 2500,
    clip: 'viewer',
  },
  {
    name: 'tem_alleles-esbl',
    // Ambler 238 and 240 at residue resolution, every row read against TEM-1
    viewportWidth: 1600,
    viewportHeight: 1100,
    url: fileSnap({
      ...closeUp(238),
      ...TABLE,
      labels: LABELS,
      highlights: HIGHLIGHTS,
      // the collapsed key leaves the rightmost highlight labels readable
      legend: { show: false },
    }),
    settle: 2500,
    clip: 'viewer',
    annotations: [
      {
        type: 'box',
        anchor: { col: amblerColumn[238], colEnd: amblerColumn[240] },
        pad: 3,
      },
      {
        type: 'text',
        text: 'Ambler 238 and 240: G238S and E240K in the cephalosporin rows',
        fontSize: 16,
        maxWidth: 520,
        anchor: {
          col: amblerColumn[238],
          colEnd: amblerColumn[240],
          alignY: 'bottom',
          dy: 44,
        },
      },
    ],
  },
  {
    name: 'tem_alleles-control',
    // the control position at the same resolution: four alleles carry M, and
    // they come from three different phenotypes
    viewportWidth: 1600,
    viewportHeight: 1100,
    url: fileSnap({
      ...closeUp(CONTROL),
      ...TABLE,
      labels: LABELS,
      highlights: HIGHLIGHTS,
      // the collapsed key leaves the rightmost highlight labels readable
      legend: { show: false },
    }),
    settle: 2500,
    clip: 'viewer',
    annotations: [
      {
        type: 'box',
        anchor: { col: amblerColumn[CONTROL] },
        pad: 3,
      },
      {
        type: 'text',
        text: `Ambler ${CONTROL}: M in four alleles of three phenotypes`,
        fontSize: 16,
        maxWidth: 460,
        anchor: {
          col: amblerColumn[CONTROL],
          alignX: 'left',
          alignY: 'bottom',
          dy: 44,
        },
      },
    ],
  },
  {
    name: 'tem_alleles-final',
    // the whole figure: the tip labels and the strips from the table, the
    // brackets over the eight columns, the alignment behind them, and the key
    // in the 240px right of the last column, clear of Ambler 276
    viewportWidth: 1760,
    viewportHeight: 1060,
    url: fileSnap({
      ...WIDE,
      ...TABLE,
      labels: LABELS,
      rowPanels: MATRIX,
      highlights: HIGHLIGHTS,
    }),
    settle: 3000,
    clip: 'viewer',
  },
]
