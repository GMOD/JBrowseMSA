import { bandsPassing, markAnnotations, readFilters } from './alignmentMarks.ts'
import { positionLabel } from './components/axis.ts'
import { packDomainLanes } from './components/msa/packDomainLanes.ts'
import {
  defaultFeaturePanelWidth,
  defaultValuePanelWidth,
} from './constants.ts'
import { featureField } from './featureFields.ts'
import { predicateNotices, predicateProblem } from './fieldPredicate.ts'
import { outlineColor } from './util.ts'

import type {
  Annotation,
  DomainBand,
  FeatureFilter,
  FeaturePosition,
  PanelAxis,
  RowFeaturesSpec,
  RowPanelSpan,
  RowPanelSpec,
  RowTextSpec,
} from './types.ts'

// the fill of a span under a scale that gives its value no color, such as a
// gene a `domain` of gene names leaves out
export const UNSCALED_FEATURE = '#d9d9d9'

// the fraction of a span a following one may cover before it takes a lane of
// its own in a `features` panel
const laneOverlap = 0.1

const rowPanelMarks: readonly RowPanelSpec['mark'][] = [
  'rect',
  'features',
  'bar',
  'point',
  'text',
]

/** whether a row panel's `mark` is one a row panel draws */
export function drawsRowPanel(panel: RowPanelSpec) {
  return rowPanelMarks.includes(panel.mark)
}

/**
 * A row panel's own width, `fitWidth` of a text panel whose width is `fit`, or
 * a default: the row height, which makes a rect cell square, a gene
 * neighborhood's width for a features panel, and 80 for a bar, point or text
 * panel. The row height is read only when used, so a panel with a width of its
 * own does not recompute on a vertical zoom.
 */
export function rowPanelWidth(
  panel: RowPanelSpec,
  view: { rowHeight: number },
  fitWidth: (panel: RowTextSpec) => number,
) {
  return panel.mark === 'text' && panel.width === 'fit'
    ? fitWidth(panel)
    : typeof panel.width === 'number'
      ? panel.width
      : panel.mark === 'features'
        ? defaultFeaturePanelWidth
        : panel.mark === 'rect'
          ? view.rowHeight
          : defaultValuePanelWidth
}

/** the header a row panel's strip draws: its `name`, else its field */
export function rowPanelHeader(panel: RowPanelSpec) {
  return (
    panel.name ??
    (panel.mark === 'features'
      ? ''
      : panel.mark === 'rect'
        ? panel.encoding.color.field
        : panel.mark === 'text'
          ? panel.encoding.text.field
          : panel.encoding.x.field)
  )
}

// one row of the row table as the channels read it. A number or a boolean
// reads as its string, the way a GFF value does, and null or an object drops
export function stringFields(row: unknown) {
  if (typeof row !== 'object' || row === null) {
    return undefined
  }
  const fields: Record<string, string> = {}
  for (const [field, value] of Object.entries(row)) {
    if (typeof value === 'string') {
      fields[field] = value
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      fields[field] = String(value)
    }
  }
  return fields
}

// the color each row takes from a field of the row table under a scale
export function colorByRow(
  rowData: Record<string, Record<string, string> | undefined>,
  field: string,
  colorOf: (value: string | undefined) => string | undefined,
) {
  const colors = new Map<string, string>()
  for (const [name, row] of Object.entries(rowData)) {
    const color = colorOf(row?.[field])
    if (color) {
      colors.set(name, color)
    }
  }
  return colors
}

// the fill and outline of every feature in a list: its own GFF `color=` first,
// then the scale an encoding resolves over one of its fields, then with no
// encoding the fill `unencoded` gives it, such as the accession palette's
export function featureColorMap(
  annotations: Annotation[],
  encoding:
    | {
        field: string
        colorOf: (value: string | undefined) => string | undefined
      }
    | undefined,
  unencoded: (annotation: Annotation) => string,
) {
  const strokes = new Map<string, string>()
  const strokeOf = (fill: string) => {
    const hit = strokes.get(fill)
    if (hit !== undefined) {
      return hit
    }
    const stroke = outlineColor(fill)
    strokes.set(fill, stroke)
    return stroke
  }
  const fills = new Map<string | undefined, string>()
  const fillOf = (value: string | undefined) => {
    let fill = fills.get(value)
    if (fill === undefined) {
      fill = encoding?.colorOf(value) ?? UNSCALED_FEATURE
      fills.set(value, fill)
    }
    return fill
  }
  return new Map(
    annotations.map(annotation => {
      const fill =
        annotation.color ??
        (encoding
          ? fillOf(featureField(annotation, encoding.field))
          : unencoded(annotation))
      return [annotation, { fill, stroke: strokeOf(fill) }]
    }),
  )
}

// the text a label channel draws inside each span, for the features carrying
// the field it names
export function featureLabelMap(annotations: Annotation[], field: string) {
  const labels = new Map<Annotation, string>()
  for (const annotation of annotations) {
    const value = featureField(annotation, field)
    if (value !== undefined) {
      labels.set(annotation, value)
    }
  }
  return labels
}

/** what `packDomainLanes` needs to lay a row out, before it has its lane */
interface Unlaned {
  annotation: Annotation
  startCol: number
  endCol: number
}

type Laned<T> = T & { lane: number; laneCount: number }

function deepestLane(rows: { laneCount: number }[][]) {
  return rows.reduce((depth, row) => Math.max(depth, row[0]?.laneCount ?? 0), 0)
}

/**
 * Lanes for `position: "strandpile"`, gggenomes' `position_strandpile`: the
 * forward features stack above the line and the reverse below it, each strand
 * packing on its own. The deepest row on each side sets the grid every row lays
 * out on, so the line between the strands sits at one height down the panel and
 * a reader can scan it. A feature with no strand piles with the forward ones.
 */
function strandpileLanes<T extends Unlaned>(
  rows: [string, T[]][],
): Map<string, Laned<T>[]> {
  const piled = rows.map(([name, bands]) => {
    const reverse = packDomainLanes(
      bands.filter(b => b.annotation.strand === -1),
    )
    const forward = packDomainLanes(
      bands.filter(b => b.annotation.strand !== -1),
    )
    return { name, forward, reverse }
  })
  const up = deepestLane(piled.map(p => p.forward))
  const down = deepestLane(piled.map(p => p.reverse))
  const laneCount = up + down
  return new Map(
    piled.map(({ name, forward, reverse }) => [
      name,
      [
        // forward level 0 is the lane just above the line, stacking upward
        ...forward.map(b => ({ ...b, lane: up - 1 - b.lane, laneCount })),
        ...reverse.map(b => ({ ...b, lane: up + b.lane, laneCount })),
      ],
    ]),
  )
}

/**
 * Each row's spans laid out by a `position`, a row panel's or a features
 * track's, which is one row
 */
export function panelLanes<T extends Unlaned>(
  position: FeaturePosition | undefined,
  rows: [string, T[]][],
): Map<string, Laned<T>[]> {
  return position === 'strandpile'
    ? strandpileLanes(rows)
    : new Map(rows.map(([name, bands]) => [name, packDomainLanes(bands)]))
}

/**
 * A `features` panel's `filter` that is no list, each of its tests the panel
 * leaves out, and each notice of a test that reads (`predicateNotices`), as a
 * line naming the test
 */
export function panelFilterWarnings(panels: readonly RowPanelSpec[]) {
  return panels.flatMap((panel, i) => {
    const filter: unknown = panel.mark === 'features' ? panel.filter : undefined
    const filters: unknown[] = Array.isArray(filter) ? filter : []
    return [
      ...(filter === undefined || Array.isArray(filter)
        ? []
        : [
            `rowPanels[${i}].filter is a list of field predicates, and ${JSON.stringify(filter)} is not one, so the panel draws every feature`,
          ]),
      ...filters.flatMap((test, j) => {
        const record = `rowPanels[${i}].filter[${j}]`
        const problem = predicateProblem(test)
        return problem
          ? [`${record} is left out: ${problem}`]
          : predicateNotices(test).map(notice => `${record}: ${notice}`)
      }),
    ]
  })
}

/**
 * The spans a `features` panel draws, keyed by row name and measured in the
 * panel's own pixels, for the features passing its `filter`. `alignment` takes
 * the bands the overlay draws, at the alignment's column width. `sequence`
 * packs each row's features in its own residue positions, shifted by an
 * `align` transform, and maps the extent they cover across every row onto the
 * panel width, so a row with no alignment still has an x, and that linear
 * scale is the panel's axis. A position counts from 0 at the start of each
 * row's sequence, or at the start of the feature an `align` transform names.
 */
export function featurePanelSpans({
  panel,
  width,
  colWidth,
  domainBands,
  annotationsByRow,
  shifts,
}: {
  panel: RowFeaturesSpec
  width: number
  colWidth: number
  domainBands: Map<string, DomainBand[]>
  annotationsByRow: Record<string, Annotation[]>
  shifts: Map<string, number> | undefined
}): { spans: Map<string, RowPanelSpan[]>; axis?: PanelAxis } {
  const filter = readFilters(panel.filter)
  return panel.coordinates === 'alignment'
    ? {
        spans: panelLanes(
          panel.position,
          [...bandsPassing(domainBands, filter)].map(([name, bands]) => [
            name,
            bands.map(band => ({
              ...band,
              xStart: band.startCol * colWidth,
              xEnd: band.endCol * colWidth,
            })),
          ]),
        ),
      }
    : sequenceSpans({
        panel,
        width,
        annotationsByRow: filter
          ? passingByRow(annotationsByRow, filter)
          : annotationsByRow,
        shifts,
      })
}

function passingByRow(
  annotationsByRow: Record<string, Annotation[]>,
  filter: FeatureFilter[],
) {
  return Object.fromEntries(
    Object.entries(annotationsByRow)
      .map(
        ([name, annotations]) =>
          [name, markAnnotations(annotations, filter)] as const,
      )
      .filter(([, passing]) => passing.length > 0),
  )
}

function sequenceSpans({
  panel,
  width,
  annotationsByRow,
  shifts,
}: {
  panel: RowFeaturesSpec
  width: number
  annotationsByRow: Record<string, Annotation[]>
  shifts: Map<string, number> | undefined
}) {
  const shifted = Object.entries(annotationsByRow).map(
    ([name, annotations]) => {
      const shift = shifts?.get(name) ?? 0
      return [
        name,
        annotations.map(annotation => ({
          annotation,
          start: annotation.start - 1 + shift,
          end: annotation.end + shift,
        })),
      ] as const
    },
  )
  let min = Infinity
  let max = -Infinity
  for (const [, features] of shifted) {
    for (const { start, end } of features) {
      min = Math.min(min, start)
      max = Math.max(max, end)
    }
  }
  // a gene arrow ends where its feature does, so the extent maps onto the whole
  // panel less the pixel the rightmost stroke needs
  const drawable = Math.max(1, width - 1)
  const scale = max > min ? drawable / (max - min) : 0
  // a lane opens where a span covers more than a tenth of the one before it,
  // which keeps the genes of an operon on one lane: adjacent genes commonly
  // share a few bases, and a stop codon overlapping the next start reads as a
  // second lane over the whole row
  const spans = panelLanes(
    panel.position,
    shifted.map(([name, features]) => [
      name,
      features.map(({ annotation, start, end }) => ({
        annotation,
        xStart: (start - min) * scale,
        xEnd: (end - min) * scale,
        startCol: start,
        endCol: end - (end - start) * laneOverlap,
      })),
    ]),
  )
  const axis: PanelAxis | undefined =
    max > min
      ? {
          scale: { type: 'linear', domain: [min, max] },
          extent: [0, drawable],
          format: positionLabel,
        }
      : undefined
  return { spans, axis }
}
