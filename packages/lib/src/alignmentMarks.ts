import { packDomainLanes } from './components/msa/packDomainLanes.ts'
import { domainUnderlineHeight } from './constants.ts'
import { featureField } from './featureFields.ts'
import { predicateNotices, predicateProblem } from './fieldPredicate.ts'
import { valuesPassFilters } from './rowTransform.ts'
import { unreadMarkMembers } from './unreadMembers.ts'

import type {
  AlignmentMarkSpec,
  Annotation,
  DomainBand,
  FeatureEncodingSpec,
  FeatureFilter,
  MarkPosition,
} from './types.ts'

/**
 * A `marks` record the alignment panel draws, with the members a problem
 * refused left out. `index` is the record's place in `marks`.
 */
export interface AlignmentMark {
  index: number
  position: MarkPosition
  filter?: FeatureFilter[]
  encoding?: FeatureEncodingSpec
  height?: number | { band: number }
}

/** a `marks` record the viewer cannot draw as written, and what it drew */
export interface MarkProblem {
  rule:
    | 'mark-type'
    | 'mark-height'
    | 'mark-position'
    | 'mark-filter'
    | 'mark-member'
  /** where the record sits in the snapshot, such as `marks[1]` */
  record: string
  /** the member to look at, relative to the record */
  slot: string
  message: string
}

const unsetMarks: AlignmentMark[] = [{ index: 0, position: 'overlap' }]

const markPositions: readonly unknown[] = ['overlap', 'pile']

const defaultMarks: AlignmentMarkSpec[] = [{ mark: 'features' }]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** a `marks` record's mark definition, its bare type read as `{type}` */
function markDef(mark: unknown): Record<string, unknown> {
  const def = isRecord(mark) ? mark.mark : undefined
  return typeof def === 'string' ? { type: def } : isRecord(def) ? def : {}
}

function drawnMark(mark: unknown) {
  return markDef(mark).type === 'features'
}

function positionProblem(position: unknown) {
  return position === undefined || markPositions.includes(position)
    ? undefined
    : `position is "overlap" or "pile", and ${JSON.stringify(position)} is neither, so the mark draws over the row`
}

function heightProblem(height: unknown) {
  return height === undefined ||
    (typeof height === 'number' && height > 0) ||
    (isRecord(height) &&
      typeof height.band === 'number' &&
      height.band > 0 &&
      height.band <= 1)
    ? undefined
    : isRecord(height)
      ? {
          slot: 'mark.height.band',
          message: `band is a fraction of the row height above 0 and at most 1, and ${JSON.stringify(height.band)} is outside it, so the mark takes the height the cell fill gives it`,
        }
      : {
          slot: 'mark.height',
          message: `height is a number of pixels above 0 or {band}, and ${JSON.stringify(height)} is neither, so the mark takes the height the cell fill gives it`,
        }
}

function isMarkHeight(height: unknown): height is AlignmentMark['height'] {
  return height !== undefined && heightProblem(height) === undefined
}

function filterProblem(filter: unknown) {
  const problem = predicateProblem(filter)
  return problem === undefined
    ? undefined
    : `${problem}, so the mark draws as if the filter were left out`
}

/**
 * The problems of each `marks` record: a `mark` the alignment panel does not
 * draw, a `height` of no pixels or a `band` outside (0, 1], a `position` other than `overlap` or `pile`, a filter
 * naming no field or no test, a filter's notices (`predicateNotices`), and a
 * member the mark does not read
 */
export function markProblems(marks: unknown): MarkProblem[] {
  return marks === undefined
    ? []
    : Array.isArray(marks)
      ? recordProblems(marks)
      : [
          {
            rule: 'mark-type',
            record: 'marks',
            slot: '',
            message: `marks is ${JSON.stringify(marks)}, and marks is a list of mark records, so the one mark over every feature draws`,
          },
        ]
}

function recordProblems(marks: readonly unknown[]) {
  return marks.flatMap((mark, i): MarkProblem[] => {
    const record = `marks[${i}]`
    const height = heightProblem(markDef(mark).height)
    const position = isRecord(mark) ? positionProblem(mark.position) : undefined
    const filter = isRecord(mark) ? mark.filter : undefined
    const filters: unknown[] = Array.isArray(filter) ? filter : []
    return drawnMark(mark)
      ? [
          ...(filter === undefined || Array.isArray(filter)
            ? []
            : [
                {
                  rule: 'mark-filter' as const,
                  record,
                  slot: 'filter',
                  message: `filter is a list of field predicates, and ${JSON.stringify(filter)} is not one, so the mark draws every feature`,
                },
              ]),
          ...(height
            ? [{ rule: 'mark-height' as const, record, ...height }]
            : []),
          ...(position
            ? [
                {
                  rule: 'mark-position' as const,
                  record,
                  slot: 'position',
                  message: position,
                },
              ]
            : []),
          ...unreadMarkMembers(mark).map(({ member, message }) => ({
            rule: 'mark-member' as const,
            record,
            slot: member,
            message,
          })),
          ...filters.flatMap((test, j) => {
            const problem = filterProblem(test)
            return (problem ? [problem] : predicateNotices(test)).map(
              message => ({
                rule: 'mark-filter' as const,
                record,
                slot: `filter[${j}]`,
                message,
              }),
            )
          }),
        ]
      : [
          {
            rule: 'mark-type',
            record,
            slot: 'mark',
            message: `the alignment panel draws the mark "features", and ${JSON.stringify(isRecord(mark) ? (markDef(mark).type ?? mark.mark) : mark)} is not one, so the record draws nothing`,
          },
        ]
  })
}

/**
 * The marks the alignment panel draws: one over every feature while `marks`
 * is unset, else each `features` record with the members `markProblems`
 * refuses left out. A record of another mark draws nothing.
 */
export function alignmentMarks(
  marks: readonly AlignmentMarkSpec[] | undefined,
): AlignmentMark[] {
  return marks === undefined
    ? unsetMarks
    : marks.flatMap((mark, index) => {
        const filter = readFilters(mark.filter)
        const { height } = markDef(mark)
        return drawnMark(mark)
          ? [
              {
                index,
                position: mark.position === 'pile' ? 'pile' : 'overlap',
                ...(filter ? { filter } : {}),
                ...(mark.encoding ? { encoding: mark.encoding } : {}),
                ...(isMarkHeight(height) ? { height } : {}),
              },
            ]
          : []
      })
}

/** a mark record at `position`, which `overlap`, the default, leaves out */
function markAt(mark: AlignmentMarkSpec, position: MarkPosition) {
  const record: AlignmentMarkSpec = { ...mark }
  delete record.position
  return position === 'pile' ? { ...record, position } : record
}

/**
 * `marks` with every record the panel draws at `position`, writing out the one
 * mark over every feature where `marks` is unset or no list, and leaving every
 * other entry as written. `overlap`, the default, leaves `position` out of each
 * record, and a result that is the one default mark is unset.
 */
export function marksAtPosition(
  marks: readonly AlignmentMarkSpec[] | undefined,
  position: MarkPosition,
) {
  const listed: readonly AlignmentMarkSpec[] = Array.isArray(marks)
    ? marks
    : defaultMarks
  const placed = listed.map(mark =>
    drawnMark(mark) ? markAt(mark, position) : mark,
  )
  return JSON.stringify(placed) === JSON.stringify(defaultMarks)
    ? undefined
    : placed
}

function reads(filter: unknown): filter is FeatureFilter {
  return predicateProblem(filter) === undefined
}

/**
 * The tests of a mark's or a features panel's `filter` that read, or
 * undefined where none does and every feature passes
 */
export function readFilters(filter: unknown) {
  const tests: unknown[] = Array.isArray(filter) ? filter : []
  const read = tests.filter(reads)
  return read.length > 0 ? read : undefined
}

/** whether a feature passes every test of a mark's `filter` */
export function featurePasses(annotation: Annotation, filter: FeatureFilter[]) {
  return valuesPassFilters(field => featureField(annotation, field), filter)
}

/** the features of `annotations` a mark draws */
export function markAnnotations(
  annotations: Annotation[],
  filter: FeatureFilter[] | undefined,
) {
  return filter
    ? annotations.filter(annotation => featurePasses(annotation, filter))
    : annotations
}

function bandsWhere(
  bands: Map<string, DomainBand[]>,
  keep: (band: DomainBand) => boolean,
  relane: boolean,
) {
  const out = new Map<string, DomainBand[]>()
  for (const [name, row] of bands) {
    const kept = row.filter(keep)
    if (kept.length > 0) {
      out.set(
        name,
        relane
          ? packDomainLanes(
              kept.map((band, stackIndex) => ({ ...band, stackIndex })),
            )
          : kept,
      )
    }
  }
  return out
}

/**
 * The bands of `bands` some mark of `marks` draws, one set of lanes per row
 * between them, so piled marks stack their spans clear of each other. Where a
 * mark has no filter it draws every band, and `bands` come back as they are.
 */
export function markedBands(
  bands: Map<string, DomainBand[]>,
  marks: AlignmentMark[],
) {
  const filters = marks.map(mark => mark.filter)
  return filters.includes(undefined)
    ? bands
    : bandsWhere(
        bands,
        band =>
          filters.some(
            filter => !!filter && featurePasses(band.annotation, filter),
          ),
        true,
      )
}

/** the bands of `bands` whose feature passes `filter`, in their lanes */
export function bandsPassing(
  bands: Map<string, DomainBand[]>,
  filter: FeatureFilter[] | undefined,
) {
  return filter
    ? bandsWhere(bands, band => featurePasses(band.annotation, filter), false)
    : bands
}

/**
 * The pixel height of a mark's spans in a row, and whether they draw as a bar
 * at the foot of the row. A `height` is drawn as written, at most the row
 * height. With none, a span is the underline bar where `underline` says the
 * residues or the letters take the cells and the letters are drawn, and as
 * tall as the row otherwise.
 */
export function markSpanHeight(
  height: AlignmentMark['height'],
  { rowHeight, underline }: { rowHeight: number; underline: boolean },
) {
  const h =
    height === undefined
      ? underline
        ? Math.min(domainUnderlineHeight, rowHeight)
        : rowHeight
      : typeof height === 'number'
        ? Math.min(height, rowHeight)
        : height.band * rowHeight
  return { h, bar: height === undefined ? underline : h < rowHeight }
}

/** a row's bands ordered by start column, for a left-to-right sweep */
export function bandsByStart(bands: Map<string, DomainBand[]>) {
  return new Map(
    [...bands].map(
      ([name, row]) =>
        [name, row.toSorted((a, b) => a.startCol - b.startCol)] as const,
    ),
  )
}

/**
 * An alignment mark with its spans per row, the fill and outline of each
 * feature it draws, and the text drawn inside each span
 */
export interface ResolvedMark extends AlignmentMark {
  bands: Map<string, DomainBand[]>
  colors: Map<Annotation, { fill: string; stroke: string }>
  labels: Map<Annotation, string> | undefined
}
