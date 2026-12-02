// Reads the 11.x spellings of a snapshot's records into the 12.0 ones as the
// model loads it. A record writing both spellings keeps the old one, which
// the unread-member notices then name.

import type { MarkPosition } from './types.ts'

const pile: MarkPosition = 'pile'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function memberOf(record: object, key: string): unknown {
  return Reflect.get(record, key)
}

function withMember<T extends object>(record: T, key: string, value: unknown) {
  const copy = { ...record }
  Reflect.set(copy, key, value)
  return copy
}

function withoutMember<T extends object>(record: T, key: string) {
  const copy = { ...record }
  Reflect.deleteProperty(copy, key)
  return copy
}

/** `from` moved to `to`, where the record writes `from` and not `to` */
function renamed<T extends object>(record: T, from: string, to: string) {
  return memberOf(record, from) !== undefined &&
    memberOf(record, to) === undefined
    ? withoutMember(withMember(record, to, memberOf(record, from)), from)
    : record
}

/** `member` holding `to`, where the record writes `from` there */
function respelled<T extends object>(
  record: T,
  member: string,
  from: string,
  to: string,
) {
  return memberOf(record, member) === from
    ? withMember(record, member, to)
    : record
}

/** `legend.labels` read into `scale.names` */
export function liftColor<T extends object>(color: T) {
  const legend = memberOf(color, 'legend')
  const scale = memberOf(color, 'scale')
  const labels = isRecord(legend) ? legend.labels : undefined
  const kept = isRecord(legend) ? withoutMember(legend, 'labels') : {}
  const named = withMember(color, 'scale', {
    ...(isRecord(scale) ? scale : {}),
    names: labels,
  })
  return labels === undefined || (isRecord(scale) && scale.names !== undefined)
    ? color
    : Object.keys(kept).length > 0
      ? withMember(named, 'legend', kept)
      : withoutMember(named, 'legend')
}

/** each channel of a record's `encoding` with its color lifted */
function liftEncoding<T extends object>(record: T) {
  const encoding = memberOf(record, 'encoding')
  return isRecord(encoding)
    ? withMember(
        record,
        'encoding',
        Object.fromEntries(
          Object.entries(encoding).map(([channel, color]) => [
            channel,
            isRecord(color) ? liftColor(color) : color,
          ]),
        ),
      )
    : record
}

function liftList<T extends object>(
  list: readonly T[],
  lift: (record: T) => T,
) {
  return list.map(record => (isRecord(record) ? lift(record) : record))
}

/** a strip's `encoding.color` read into `encoding.fill`, a row panel's spelling */
function stripFill<T extends object>(record: T) {
  const encoding = memberOf(record, 'encoding')
  return memberOf(record, 'mark') === 'strip' && isRecord(encoding)
    ? withMember(record, 'encoding', renamed(encoding, 'color', 'fill'))
    : record
}

/**
 * A column track's bare `color` read into the color object its mark paints
 * through, `encoding.fill` on a strip or features track and `encoding.color`
 * on the others, where the record writes none
 */
export function colorShorthand<T extends object>(record: T) {
  const color = memberOf(record, 'color')
  const mark = memberOf(record, 'mark')
  const encoding = memberOf(record, 'encoding')
  const slot = mark === 'strip' || mark === 'features' ? 'fill' : 'color'
  const written = isRecord(encoding) ? encoding : {}
  return typeof color === 'string' &&
    typeof mark === 'string' &&
    written[slot] === undefined
    ? withoutMember(
        withMember(record, 'encoding', {
          ...written,
          [slot]: { value: color },
        }),
        'color',
      )
    : record
}

const recordLifts: (<T extends object>(record: T) => T)[] = [
  record => renamed(record, 'kind', 'mark'),
  record => renamed(record, 'header', 'name'),
  record => respelled(record, 'x', 'position', 'residue'),
  record => respelled(record, 'position', 'identity', 'pile'),
  stripFill,
  colorShorthand,
  liftEncoding,
]

/** row panels, column tracks or alignment marks in their 12.0 spelling */
export function liftRecords<T extends object>(records: readonly T[]) {
  return liftList(records, record =>
    recordLifts.reduce((lifted, lift) => lift(lifted), record),
  )
}

/** encodings in their 12.0 spelling */
export function liftEncodings<T extends object>(encodings: readonly T[]) {
  return liftList(encodings, encoding =>
    liftColor(respelled(encoding, 'channel', 'tipLabel', 'rowLabelColor')),
  )
}

/** the 11.x top-level keys a lift reads, with `subFeatureRows` while `markPosition` is unwritten */
const liftedKeys = new Set([
  'bgColor',
  'colorSchemeName',
  'customColorScheme',
  'domainFill',
])

/**
 * What a snapshot wrote at its top level that a lift did not read: `keys`,
 * which the model checks against its own properties, and `notes` on an 11.x
 * key written beside its 12.0 spelling
 */
export interface SnapshotInput {
  keys: string[]
  notes: string[]
}

function snapshotInput(snapshot: Record<string, unknown>): SnapshotInput {
  const both =
    snapshot.subFeatureRows !== undefined && snapshot.markPosition !== undefined
  return {
    keys: Object.keys(snapshot).filter(
      key =>
        !liftedKeys.has(key) &&
        key !== 'subFeatureRows' &&
        key !== 'snapshotInput',
    ),
    notes: both
      ? [
          'subFeatureRows is the 11.x spelling of markPosition, which the viewer reads in its place',
        ]
      : [],
  }
}

export interface SpelledSnapshot {
  subFeatureRows?: boolean
  markPosition?: string
  encodings?: readonly object[]
  rowPanels?: readonly object[]
  columnTracks?: readonly object[]
  marks?: readonly object[]
}

/**
 * The snapshot with each record's 11.x spelling read into the 12.0 one; see
 * the "Upgrading from 11" table in docs/layers.md
 */
export function liftSpellings<S extends SpelledSnapshot>(snapshot: S) {
  return isRecord(snapshot)
    ? {
        ...snapshot,
        snapshotInput: snapshotInput(snapshot),
        ...(snapshot.subFeatureRows === true &&
        snapshot.markPosition === undefined
          ? { markPosition: pile }
          : {}),
        ...(snapshot.encodings
          ? { encodings: liftEncodings(snapshot.encodings) }
          : {}),
        ...(snapshot.rowPanels
          ? { rowPanels: liftRecords(snapshot.rowPanels) }
          : {}),
        ...(snapshot.columnTracks
          ? { columnTracks: liftRecords(snapshot.columnTracks) }
          : {}),
        ...(snapshot.marks ? { marks: liftRecords(snapshot.marks) } : {}),
      }
    : snapshot
}
