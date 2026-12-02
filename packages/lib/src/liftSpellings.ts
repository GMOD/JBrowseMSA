// Reads the 11.x spellings of a snapshot's records into the 12.0 ones as the
// model loads it. A record writing both spellings keeps the old one, which
// the unread-member notices then name.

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

/** an `encoding.fill` read into `encoding.color`, the host's one paint of a mark */
function fillColor<T extends object>(record: T) {
  const encoding = memberOf(record, 'encoding')
  return isRecord(encoding)
    ? withMember(record, 'encoding', renamed(encoding, 'fill', 'color'))
    : record
}

/** a column track's bare `color` read into `encoding.color`, where the record writes none */
export function colorShorthand<T extends object>(record: T) {
  const color = memberOf(record, 'color')
  const encoding = memberOf(record, 'encoding')
  const written = isRecord(encoding) ? encoding : {}
  return typeof color === 'string' && written.color === undefined
    ? withoutMember(
        withMember(record, 'encoding', { ...written, color: { value: color } }),
        'color',
      )
    : record
}

const recordLifts: (<T extends object>(record: T) => T)[] = [
  record => renamed(record, 'kind', 'mark'),
  record => respelled(record, 'mark', 'arc', 'link'),
  record => respelled(record, 'mark', 'strip', 'rect'),
  record => renamed(record, 'header', 'name'),
  record => respelled(record, 'position', 'identity', 'pile'),
  fillColor,
  colorShorthand,
  liftEncoding,
]

/**
 * a text track's 11.x `data` read into `values`, where the record writes none.
 * A track naming no mark, as the URL shorthand's may, counts as a text track.
 */
export function textValues<T extends object>(record: T) {
  const mark = memberOf(record, 'mark') ?? memberOf(record, 'kind')
  return mark === undefined || mark === 'text'
    ? renamed(record, 'data', 'values')
    : record
}

/** row panels, column tracks or alignment marks in their 12.0 spelling */
export function liftRecords<T extends object>(records: readonly T[]) {
  return liftList(records, record =>
    recordLifts.reduce((lifted, lift) => lift(lifted), record),
  )
}

const coordinatesOfX = new Map([
  ['column', 'alignment'],
  ['position', 'sequence'],
])

/** a features panel's 11.x `x` read into `coordinates`, where the record writes none */
function xCoordinates<T extends object>(record: T) {
  const x = memberOf(record, 'x')
  const coordinates = typeof x === 'string' ? coordinatesOfX.get(x) : undefined
  return coordinates !== undefined &&
    memberOf(record, 'coordinates') === undefined
    ? withoutMember(withMember(record, 'coordinates', coordinates), 'x')
    : record
}

/**
 * a point panel's 11.x `size` read into `encoding.size` where the record
 * writes none, and a bare `encoding.size` number into `{ value }`
 */
function pointSize<T extends object>(record: T) {
  const encoding = memberOf(record, 'encoding')
  const written = isRecord(encoding) ? encoding : {}
  const size = written.size ?? memberOf(record, 'size')
  return memberOf(record, 'mark') === 'point' && typeof size === 'number'
    ? withMember(
        written.size === undefined ? withoutMember(record, 'size') : record,
        'encoding',
        { ...written, size: { value: size } },
      )
    : record
}

/** row panels in their 12.0 spelling */
export function liftRowPanels<T extends object>(panels: readonly T[]) {
  return liftList(liftRecords(panels), panel => pointSize(xCoordinates(panel)))
}

/** column tracks in their 12.0 spelling */
export function liftColumnTracks<T extends object>(tracks: readonly T[]) {
  return liftList(liftRecords(tracks), textValues)
}

/** encodings in their 12.0 spelling */
export function liftEncodings<T extends object>(encodings: readonly T[]) {
  return liftList(encodings, encoding =>
    liftColor(
      respelled(
        respelled(encoding, 'channel', 'tipLabel', 'rowLabelColor'),
        'channel',
        'featureFill',
        'featureColor',
      ),
    ),
  )
}

const cladeOps = new Set(['collapse', 'focus', 'rotate'])

/** an 11.x clade `mark` that sets tree state read into `op`, where the record writes none */
function cladeOp<T extends object>(record: T) {
  const mark = memberOf(record, 'mark')
  return typeof mark === 'string' && cladeOps.has(mark)
    ? renamed(record, 'mark', 'op')
    : record
}

/** clades in their 12.0 spelling */
export function liftClades<T extends object>(clades: readonly T[]) {
  return liftList(clades, clade =>
    cladeOp(respelled(clade, 'mark', 'highlight', 'band')),
  )
}

/** the 11.x top-level keys a lift reads */
const liftedKeys = new Set([
  'bgColor',
  'colorSchemeName',
  'customColorScheme',
  'domainFill',
  'subFeatureRows',
  'turnedOffTracks',
  'trackHeights',
  'rowTransform',
  'treeOrder',
  'treeRoot',
])

const noMembers: Record<string, unknown> = {}

function rowTransformOf(snapshot: Record<string, unknown>) {
  return isRecord(snapshot.rowTransform) ? snapshot.rowTransform : noMembers
}

/**
 * Each 11.x spelling a lift reads, as the snapshot writes it, with its 12.0
 * spelling and the top-level `key` holding that, which written stops the lift
 */
function retiredSpellings(snapshot: Record<string, unknown>) {
  const { filter, sort, facet } = rowTransformOf(snapshot)
  return [
    {
      from: 'turnedOffTracks',
      to: 'tracks',
      key: 'tracks',
      value: snapshot.turnedOffTracks,
    },
    {
      from: 'trackHeights',
      to: 'tracks',
      key: 'tracks',
      value: snapshot.trackHeights,
    },
    {
      from: 'rowTransform.filter',
      to: 'rows.filter',
      key: 'rows',
      value: filter,
    },
    { from: 'rowTransform.sort', to: 'rows.sort', key: 'rows', value: sort },
    { from: 'rowTransform.facet', to: 'facet', key: 'facet', value: facet },
    {
      from: 'treeOrder',
      to: 'rows.tree.order',
      key: 'rows',
      value: snapshot.treeOrder,
    },
    {
      from: 'treeRoot',
      to: 'rows.tree.root',
      key: 'rows',
      value: snapshot.treeRoot,
    },
  ]
}

/**
 * What a snapshot wrote at its top level that a lift did not read: `keys`,
 * which the model checks against its own properties, and `notes` on an 11.x
 * key written beside its 12.0 spelling
 */
export interface SnapshotInput {
  keys: string[]
  notes: string[]
}

/** each `marks` record writing its own `position` beside 11.x `subFeatureRows: true` */
function subFeatureRowsNotes(snapshot: Record<string, unknown>) {
  const marks: unknown[] =
    snapshot.subFeatureRows === true && Array.isArray(snapshot.marks)
      ? snapshot.marks
      : []
  return marks.flatMap((mark, i) =>
    isRecord(mark) && mark.position !== undefined
      ? [
          `subFeatureRows is the 11.x spelling of marks[].position, and marks[${i}] writes its own position, which the viewer reads in its place`,
        ]
      : [],
  )
}

function snapshotInput(snapshot: Record<string, unknown>): SnapshotInput {
  return {
    keys: Object.keys(snapshot).filter(
      key => !liftedKeys.has(key) && key !== 'snapshotInput',
    ),
    notes: [
      ...subFeatureRowsNotes(snapshot),
      ...retiredSpellings(snapshot).flatMap(({ from, to, key, value }) =>
        value !== undefined && snapshot[key] !== undefined
          ? [
              `${from} is the 11.x spelling of ${to}, which the viewer reads in its place`,
            ]
          : [],
      ),
    ],
  }
}

function entriesOf(value: unknown) {
  return isRecord(value) ? Object.entries(value) : []
}

/** the 11.x `trackHeights` key of a track whose 12.0 key differs */
const heightKeys = new Map([['arc', 'link']])

/** 11.x `turnedOffTracks` and `trackHeights` read into one `tracks` entry per key */
function liftTracks(snapshot: Record<string, unknown>) {
  const tracks: Record<string, { show?: boolean; height?: number }> = {}
  for (const [id, off] of entriesOf(snapshot.turnedOffTracks)) {
    if (typeof off === 'boolean') {
      tracks[id] = { show: !off }
    }
  }
  for (const [given, height] of entriesOf(snapshot.trackHeights)) {
    const key = heightKeys.get(given) ?? given
    if (typeof height === 'number') {
      tracks[key] = { ...tracks[key], height }
    }
  }
  return snapshot.tracks === undefined && Object.keys(tracks).length > 0
    ? { tracks }
    : {}
}

/**
 * 11.x `rowTransform.filter` and `.sort`, `treeOrder` and `treeRoot` read
 * into one `rows`, where the snapshot writes none
 */
function liftRows(snapshot: Record<string, unknown>) {
  const { filter, sort } = rowTransformOf(snapshot)
  const { treeOrder, treeRoot } = snapshot
  const tree = {
    ...(treeOrder === undefined ? {} : { order: treeOrder }),
    ...(treeRoot === undefined ? {} : { root: treeRoot }),
  }
  const rows = {
    ...(filter === undefined ? {} : { filter }),
    ...(sort === undefined ? {} : { sort }),
    ...(Object.keys(tree).length > 0 ? { tree } : {}),
  }
  return snapshot.rows === undefined && Object.keys(rows).length > 0
    ? { rows }
    : {}
}

/**
 * `facet` stored as `{ field, sort? }`: a field name read as `{ field }`, and
 * 11.x `rowTransform.facet` read in where the snapshot writes no `facet`
 */
function liftFacet(snapshot: Record<string, unknown>) {
  const facet = snapshot.facet ?? rowTransformOf(snapshot).facet
  return facet === undefined
    ? {}
    : { facet: typeof facet === 'string' ? { field: facet } : facet }
}

/**
 * Alignment marks in their 12.0 spelling, with 11.x `subFeatureRows: true`
 * read into `position: "pile"` on each mark that writes no position, and the
 * one mark over every feature written out where `marks` is unset
 */
function liftMarks(snapshot: SpelledSnapshot) {
  const marks = snapshot.marks && liftRecords(snapshot.marks)
  return snapshot.subFeatureRows === true
    ? {
        marks: (marks ?? [{ mark: 'features' }]).map(mark =>
          isRecord(mark) && mark.position === undefined
            ? { ...mark, position: 'pile' }
            : mark,
        ),
      }
    : marks
      ? { marks }
      : {}
}

export interface SpelledSnapshot {
  subFeatureRows?: boolean
  encodings?: readonly object[]
  rowPanels?: readonly object[]
  columnTracks?: readonly object[]
  marks?: readonly object[]
  clades?: readonly object[]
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
        ...(snapshot.encodings
          ? { encodings: liftEncodings(snapshot.encodings) }
          : {}),
        ...(snapshot.rowPanels
          ? { rowPanels: liftRowPanels(snapshot.rowPanels) }
          : {}),
        ...(snapshot.columnTracks
          ? { columnTracks: liftColumnTracks(snapshot.columnTracks) }
          : {}),
        ...liftMarks(snapshot),
        ...(snapshot.clades ? { clades: liftClades(snapshot.clades) } : {}),
        ...liftTracks(snapshot),
        ...liftRows(snapshot),
        ...liftFacet(snapshot),
      }
    : snapshot
}
