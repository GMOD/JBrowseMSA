// Reads the 11.x and 12.x spellings of a snapshot's records into the 13.0
// ones as the model loads it. A record writing both spellings keeps the old
// one, which the unread-member notices then name.

import {
  defaultLabelsAlign,
  defaultLegendShown,
  defaultOverviewHeight,
  isScrollZoomAxis,
} from './constants.ts'
import { normalResidues } from './residues.ts'

import type { ResidueScale, Residues } from './residues.ts'
import type { LabelAlign } from './types.ts'

/** the host defaults a lift reads: the residues and the label side a view writing none draws */
export interface LiftHost {
  residues?: Residues
  labels?: { align?: LabelAlign }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

type Spelled = Record<string, unknown>

function withMember(record: Spelled, key: string, value: unknown): Spelled {
  return { ...record, [key]: value }
}

function withoutMember(record: Spelled, key: string): Spelled {
  return Object.fromEntries(
    Object.entries(record).filter(([member]) => member !== key),
  )
}

/** `from` moved to `to`, where the record writes `from` and not `to` */
function renamed(record: Spelled, from: string, to: string) {
  return record[from] !== undefined && record[to] === undefined
    ? withoutMember(withMember(record, to, record[from]), from)
    : record
}

/** `member` holding `to`, where the record writes `from` there */
function respelled(record: Spelled, member: string, from: string, to: string) {
  return record[member] === from ? withMember(record, member, to) : record
}

/** `legend.labels` read into `scale.names` */
function liftLabels(color: Spelled) {
  const { legend, scale } = color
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

/** `legend.missingLabel` read into `legend.invalid` */
function liftMissingLabel(color: Spelled) {
  const { legend } = color
  return isRecord(legend) &&
    legend.missingLabel !== undefined &&
    legend.invalid === undefined
    ? withMember(color, 'legend', renamed(legend, 'missingLabel', 'invalid'))
    : color
}

/** an 11.x color object's legend members read into their 13.0 spellings */
export function liftColor(color: Spelled) {
  return liftLabels(liftMissingLabel(color))
}

/** each channel of an `encoding` with its color lifted */
function liftChannels(encoding: Spelled) {
  return Object.fromEntries(
    Object.entries(encoding).map(([channel, color]) => [
      channel,
      isRecord(color) ? liftColor(color) : color,
    ]),
  )
}

/** each channel of a record's `encoding` with its color lifted */
function liftEncoding(record: Spelled) {
  const { encoding } = record
  return isRecord(encoding)
    ? withMember(record, 'encoding', liftChannels(encoding))
    : record
}

/** a record lifted where `value` is one, and `value` as it is otherwise */
function onRecord(lift: (record: Spelled) => Spelled) {
  return (value: unknown) => (isRecord(value) ? lift(value) : value)
}

/** the `labels`, `branches` or `nodes` part with its color objects lifted */
export const liftPart = onRecord(liftEncoding)

/** the top-level `encoding` with its color objects lifted */
export const liftFeatureEncoding = onRecord(liftChannels)

function rangeEnd(end: unknown) {
  const n =
    typeof end === 'number'
      ? end
      : typeof end === 'string' && end.trim() !== ''
        ? Number(end)
        : Number.NaN
  return end === null ? null : Number.isFinite(n) ? n : undefined
}

/** a 12.x predicate `range`'s two ends, each a number or null, or undefined where it holds no such pair */
function rangeEnds(range: unknown) {
  const ends =
    Array.isArray(range) && range.length === 2 ? range.map(rangeEnd) : []
  const [low, high] = ends
  return ends.length === 2 && low !== undefined && high !== undefined
    ? { low, high }
    : undefined
}

function isUnsetOrNumber(value: unknown) {
  return value === undefined || typeof value === 'number'
}

/**
 * The bounds a 12.x `range` lifts into, each the narrower beside a written
 * one, and `valid: true` for `[null, null]`, which kept every number; none
 * where the predicate's own `gte` or `lte` is no number, which stays named
 */
function rangeBounds(filter: Spelled) {
  const ends = rangeEnds(filter.range)
  const { gte, lte } = filter
  return ends === undefined || !isUnsetOrNumber(gte) || !isUnsetOrNumber(lte)
    ? undefined
    : ends.low === null && ends.high === null
      ? { valid: true }
      : {
          ...(ends.low === null
            ? {}
            : {
                gte:
                  typeof gte === 'number' ? Math.max(gte, ends.low) : ends.low,
              }),
          ...(ends.high === null
            ? {}
            : {
                lte:
                  typeof lte === 'number'
                    ? Math.min(lte, ends.high)
                    : ends.high,
              }),
        }
}

/** a 12.x predicate's `range` read into the bounds `rangeBounds` gives */
function liftRange(filter: Spelled) {
  const bounds = rangeBounds(filter)
  return bounds ? withoutMember({ ...filter, ...bounds }, 'range') : filter
}

/** a 12.x `oneOf` with the `null` members R writes for an NA left out, which matched nothing */
function withoutNulls(filter: Spelled) {
  const { oneOf } = filter
  return Array.isArray(oneOf) && oneOf.includes(null)
    ? withMember(
        filter,
        'oneOf',
        oneOf.filter(value => value !== null),
      )
    : filter
}

/** a field predicate in its 13.0 spelling */
export const liftPredicate = onRecord(filter => withoutNulls(liftRange(filter)))

function liftFilters(filters: unknown) {
  return Array.isArray(filters) ? filters.map(liftPredicate) : filters
}

/** a record's `filter` with each predicate in its 13.0 spelling */
function liftFilter(record: Spelled) {
  return record.filter === undefined
    ? record
    : withMember(record, 'filter', liftFilters(record.filter))
}

/** `rows` with the color object of `rows.color` and the predicates of `rows.filter` lifted */
export const liftRows = onRecord(rows =>
  liftFilter(
    isRecord(rows.color)
      ? withMember(rows, 'color', liftColor(rows.color))
      : rows,
  ),
)

/** an `encoding.fill` read into `encoding.color`, the host's one paint of a mark */
function fillColor(record: Spelled) {
  const { encoding } = record
  return isRecord(encoding)
    ? withMember(record, 'encoding', renamed(encoding, 'fill', 'color'))
    : record
}

/**
 * a column track's bare `color` read into `encoding.color`, and left out
 * where the record writes `encoding.color`, which 11.x read in its place
 */
function colorShorthand(record: Spelled) {
  const { color, encoding } = record
  const written = isRecord(encoding) ? encoding : {}
  return typeof color !== 'string'
    ? record
    : written.color === undefined
      ? withoutMember(
          withMember(record, 'encoding', {
            ...written,
            color: { value: color },
          }),
          'color',
        )
      : withoutMember(record, 'color')
}

function hasEncodingColor(track: Spelled) {
  return isRecord(track.encoding) && track.encoding.color !== undefined
}

/** a note on each column track whose bare `color` the lift leaves out */
function colorShorthandNotes(tracks: unknown) {
  const list: unknown[] = Array.isArray(tracks) ? tracks : []
  return list.flatMap((given, i) => {
    const track = isRecord(given) ? fillColor(given) : {}
    const { encoding } = track
    return typeof track.color === 'string' &&
      isRecord(encoding) &&
      encoding.color !== undefined
      ? [
          `columnTracks[${i}]: color is a spec's shorthand and the 12.x snapshot spelling of encoding.color.value, and the track writes encoding.color, which the viewer reads in its place`,
        ]
      : []
  })
}

const recordLifts: ((record: Spelled) => Spelled)[] = [
  record => renamed(record, 'kind', 'mark'),
  record => respelled(record, 'mark', 'arc', 'link'),
  record => respelled(record, 'mark', 'strip', 'rect'),
  record => renamed(record, 'header', 'name'),
  record => respelled(record, 'position', 'identity', 'pile'),
  fillColor,
  liftEncoding,
  liftFilter,
]

function liftRecord(record: Spelled) {
  return recordLifts.reduce((lifted, lift) => lift(lifted), record)
}

/**
 * a text track's 11.x `data` read into `values`, where the record writes none.
 * A track naming no mark, as the URL shorthand's may, counts as a text track.
 */
function textValues(record: Spelled) {
  const mark = record.mark ?? record.kind
  return mark === undefined || mark === 'text'
    ? renamed(record, 'data', 'values')
    : record
}

const coordinatesOfX = new Map([
  ['column', 'alignment'],
  ['position', 'sequence'],
])

/** a features panel's 11.x `x` read into `coordinates`, where the record writes none */
function xCoordinates(record: Spelled) {
  const { x } = record
  const coordinates = typeof x === 'string' ? coordinatesOfX.get(x) : undefined
  return record.mark === 'features' &&
    coordinates !== undefined &&
    record.coordinates === undefined
    ? withoutMember(withMember(record, 'coordinates', coordinates), 'x')
    : record
}

/**
 * a point panel's 11.x `size` read into `encoding.size` where the record
 * writes none, and a bare `encoding.size` number into `{ value }`
 */
function pointSize(record: Spelled) {
  const { encoding } = record
  const written = isRecord(encoding) ? encoding : {}
  const size = written.size ?? record.size
  return record.mark === 'point' && typeof size === 'number'
    ? withMember(
        written.size === undefined ? withoutMember(record, 'size') : record,
        'encoding',
        { ...written, size: { value: size } },
      )
    : record
}

/**
 * a 12.x alignment mark's `height` read into its mark definition, `mark:
 * {type, height}`, where the definition holds none
 */
function markHeight(record: Spelled) {
  const { mark, height } = record
  const def =
    typeof mark === 'string'
      ? { type: mark }
      : isRecord(mark) && mark.height === undefined
        ? mark
        : undefined
  return height === undefined || def === undefined
    ? record
    : withoutMember(withMember(record, 'mark', { ...def, height }), 'height')
}

/** an alignment mark in its 13.0 spelling */
export const liftMark = onRecord(mark => markHeight(liftRecord(mark)))

/** `marks` with each record in its 13.0 spelling, where it is a list */
export function liftMarks(marks: unknown) {
  return Array.isArray(marks) ? marks.map(liftMark) : marks
}

/** a row panel in its 13.0 spelling */
export const liftRowPanel = onRecord(panel =>
  pointSize(xCoordinates(liftRecord(panel))),
)

/** a column track in its 13.0 spelling */
export const liftColumnTrack = onRecord(track =>
  textValues(colorShorthand(liftRecord(track))),
)

const cladeOps = new Set(['collapse', 'focus', 'rotate'])

/** an 11.x clade `mark` that sets tree state read into `op`, where the record writes none */
function cladeOp(record: Spelled) {
  const { mark } = record
  return typeof mark === 'string' && cladeOps.has(mark)
    ? renamed(record, 'mark', 'op')
    : record
}

/** a clade in its 13.0 spelling */
export const liftClade = onRecord(clade =>
  cladeOp(respelled(clade, 'mark', 'highlight', 'band')),
)

/** the 11.x and 12.x top-level keys a lift reads */
export const liftedKeys = new Set([
  'residueColor',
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
  'encodings',
  'drawNodeBubbles',
  'drawNodeLabels',
  'drawLabels',
  'labelsAlignRight',
  'drawTree',
  'showBranchLen',
  'showTreeOverview',
  'overviewHeight',
  'drawMsaLetters',
  'showDomainLegend',
  'scrollZoomAxis',
])

const noMembers: Record<string, unknown> = {}

function rowTransformOf(snapshot: Record<string, unknown>) {
  return isRecord(snapshot.rowTransform) ? snapshot.rowTransform : noMembers
}

/**
 * Each 11.x spelling a lift reads, as the snapshot writes it, with its 13.0
 * spelling and the path holding that, which written stops the lift
 */
function retiredSpellings(snapshot: Record<string, unknown>) {
  const { filter, sort, facet } = rowTransformOf(snapshot)
  return [
    ...residueKeys.map(from => ({
      from,
      to: 'residues',
      key: 'residues',
      value: snapshot[from],
    })),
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
      key: 'rows.filter',
      value: filter,
    },
    {
      from: 'rowTransform.sort',
      to: 'rows.sort',
      key: 'rows.sort',
      value: sort,
    },
    { from: 'rowTransform.facet', to: 'facet', key: 'facet', value: facet },
    {
      from: 'treeOrder',
      to: 'rows.tree.order',
      key: 'rows.tree.order',
      value: snapshot.treeOrder,
    },
    {
      from: 'treeRoot',
      to: 'rows.tree.root',
      key: 'rows.tree.root',
      value: snapshot.treeRoot,
    },
  ]
}

/** the release whose spelling a lift reads */
type Release = '11.x' | '12.x'

/** a retired member a lift read, and the 13.0 spelling the viewer reads it as */
export interface LiftedSpelling {
  from: string
  to: string
}

/**
 * What a snapshot wrote at its top level: `keys`, the ones a lift did not
 * read, which the model checks against its own properties, `notes` on a
 * retired key written beside its 13.0 spelling, and `lifted`, each 11.x or
 * 12.x member a lift read
 */
export interface SnapshotInput {
  keys: string[]
  notes: string[]
  lifted: LiftedSpelling[]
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

/**
 * Each 11.x or 12.x member `snapshot` writes that a lift reads, with its
 * 13.0 spelling, leaving out one whose 13.0 spelling the snapshot also
 * writes, which `snapshotInput`'s notes name. A setting at its old default is
 * read and leaves nothing in the part.
 */
function liftedSpellings(
  snapshot: Record<string, unknown>,
  lifts: PartLift[],
): LiftedSpelling[] {
  const settings = settingPaths.map(([from, , to]) => ({
    from,
    to,
    key: to,
    value: snapshot[from],
  }))
  return [
    ...lifts.filter(({ from }) => from.startsWith('encodings[')),
    ...[...retiredSpellings(snapshot), ...settings].filter(
      ({ key, value }) =>
        value !== undefined && valueAt(snapshot, key) === undefined,
    ),
    ...(snapshot.subFeatureRows === true
      ? [{ from: 'subFeatureRows', to: 'marks[].position' }]
      : []),
    ...scrollZoomSpellings(snapshot),
    ...recordSpellings(snapshot),
  ].map(({ from, to }) => ({ from, to }))
}

/** a 12.x `scrollZoom: true` and its `scrollZoomAxis`, read into the one `scrollZoom` */
function liftScrollZoom(snapshot: Spelled) {
  const { scrollZoom, scrollZoomAxis } = snapshot
  return scrollZoom === true
    ? {
        scrollZoom: isScrollZoomAxis(scrollZoomAxis) ? scrollZoomAxis : 'both',
      }
    : {}
}

function scrollZoomSpellings(snapshot: Spelled) {
  const lifted = liftScrollZoom(snapshot).scrollZoom
  return lifted === undefined
    ? []
    : [
        { from: 'scrollZoom: true', to: `scrollZoom: "${lifted}"` },
        ...(isScrollZoomAxis(snapshot.scrollZoomAxis)
          ? [{ from: 'scrollZoomAxis', to: 'scrollZoom' }]
          : []),
      ]
}

/**
 * a note on a 12.x `scrollZoomAxis` the lift does not read: beside a 13.0
 * `scrollZoom`, or with scroll-zoom off, where it zoomed nothing
 */
function scrollZoomNotes({ scrollZoom, scrollZoomAxis }: Spelled) {
  return scrollZoomAxis === undefined || scrollZoom === true
    ? []
    : [
        typeof scrollZoom === 'string'
          ? 'scrollZoomAxis is the 12.x spelling of scrollZoom, which the viewer reads in its place'
          : 'scrollZoomAxis is the 12.x axis of a scrollZoom that is off, so nothing reads it',
      ]
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/**
 * each predicate of `filters` writing a 12.x `range`, with the bounds it
 * became, and a 12.x `oneOf` holding R's `null`, with the list it became
 */
function predicateSpellings(filters: unknown, path: string) {
  return listOf(filters).flatMap((filter, i) => {
    const at = `${path}[${i}]`
    const written = isRecord(filter) ? filter : noMembers
    const bounds = rangeBounds(written)
    const kept = withoutNulls(written)
    return [
      ...(bounds
        ? [
            {
              from: `${at}.range`,
              to: Object.entries(bounds)
                .map(([key, value]) => `${at}.${key}: ${JSON.stringify(value)}`)
                .join(', '),
            },
          ]
        : []),
      ...(kept === written
        ? []
        : [
            {
              from: `${at}.oneOf: ${JSON.stringify(written.oneOf)}`,
              to: `${at}.oneOf: ${JSON.stringify(kept.oneOf)}`,
            },
          ]),
    ]
  })
}

/**
 * Each 12.x member of a record the lifts read: a predicate's `range`, a
 * mark's `height`, and a column track's bare `color`
 */
function recordSpellings(snapshot: Spelled) {
  const rows = isRecord(snapshot.rows) ? snapshot.rows : noMembers
  return [
    ...predicateSpellings(
      rows.filter ?? rowTransformOf(snapshot).filter,
      'rows.filter',
    ),
    ...listOf(snapshot.marks).flatMap((given, i) => {
      const mark = isRecord(given) ? renamed(given, 'kind', 'mark') : noMembers
      return [
        ...predicateSpellings(mark.filter, `marks[${i}].filter`),
        ...(markHeight(mark) === mark
          ? []
          : [{ from: `marks[${i}].height`, to: `marks[${i}].mark.height` }]),
      ]
    }),
    ...listOf(snapshot.rowPanels).flatMap((panel, i) =>
      isRecord(panel)
        ? predicateSpellings(panel.filter, `rowPanels[${i}].filter`)
        : [],
    ),
    ...listOf(snapshot.columnTracks).flatMap((track, i) =>
      isRecord(track) &&
      typeof track.color === 'string' &&
      !hasEncodingColor(fillColor(track))
        ? [
            {
              from: `columnTracks[${i}].color`,
              to: `columnTracks[${i}].encoding.color.value`,
            },
          ]
        : [],
    ),
  ]
}

function snapshotInput(
  snapshot: Record<string, unknown>,
  partNotes: string[],
  lifts: PartLift[],
): SnapshotInput {
  return {
    lifted: liftedSpellings(snapshot, lifts),
    keys: Object.keys(snapshot).filter(
      key => !liftedKeys.has(key) && key !== 'snapshotInput',
    ),
    notes: [
      ...subFeatureRowsNotes(snapshot),
      ...scrollZoomNotes(snapshot),
      ...partNotes,
      ...retiredSpellings(snapshot).flatMap(({ from, to, key, value }) =>
        value !== undefined && valueAt(snapshot, key) !== undefined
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

/** the track ids an 11.x `trackHeights` kind key resized together */
const heightKeyTracks = new Map([
  ['bar', ['conservation', 'property-conservation']],
  ['logo', ['sequence-logo']],
  ['arc', ['base-pairs']],
])

/** the track ids an 11.x `trackHeights` key sized: a kind's, or `own:<id>` */
function heightKeyIds(key: string) {
  return key.startsWith('own:')
    ? [key.slice('own:'.length)]
    : (heightKeyTracks.get(key) ?? [])
}

/**
 * 11.x `turnedOffTracks` and `trackHeights` read into one `tracks` entry per
 * track id, and a note on a `trackHeights` key no track had
 */
function liftTracks(snapshot: Record<string, unknown>) {
  const tracks: Record<string, { show?: boolean; height?: number }> = {}
  for (const [id, off] of entriesOf(snapshot.turnedOffTracks)) {
    if (typeof off === 'boolean') {
      tracks[id] = { show: !off }
    }
  }
  for (const [key, height] of entriesOf(snapshot.trackHeights)) {
    for (const id of heightKeyIds(key)) {
      if (typeof height === 'number') {
        tracks[id] = { ...tracks[id], height }
      }
    }
  }
  return snapshot.tracks === undefined && Object.keys(tracks).length > 0
    ? { tracks }
    : {}
}

/**
 * `tracks` with each entry's `show` and `height` of the types the viewer
 * reads, and nothing else, which `trackNotes` names
 */
function readTracks(snapshot: Record<string, unknown>) {
  return isRecord(snapshot.tracks)
    ? {
        tracks: Object.fromEntries(
          entriesOf(snapshot.tracks).flatMap(([id, entry]) => {
            const { show, height } = isRecord(entry) ? entry : {}
            const read = {
              ...(typeof show === 'boolean' ? { show } : {}),
              ...(typeof height === 'number' ? { height } : {}),
            }
            return Object.keys(read).length > 0 ? [[id, read]] : []
          }),
        ),
      }
    : snapshot.tracks === undefined
      ? {}
      : { tracks: {} }
}

const trackMembers = new Map([
  ['show', 'boolean'],
  ['height', 'number'],
])

/**
 * A note on each 11.x `trackHeights` key no track had, on `tracks` that is no
 * object, and on each `tracks` entry that is no object or writes a member
 * other than a boolean `show` and a number `height`
 */
function trackNotes(snapshot: Record<string, unknown>) {
  return [
    ...(snapshot.tracks === undefined || isRecord(snapshot.tracks)
      ? []
      : [
          `tracks is ${JSON.stringify(snapshot.tracks)}, and tracks is an object of {show, height} by track id, so nothing reads it`,
        ]),
    ...entriesOf(snapshot.trackHeights).flatMap(([key]) =>
      heightKeyIds(key).length === 0
        ? [
            `trackHeights.${key} names no track: 11.x keyed a height by bar, logo, arc or own:<id>, so nothing reads it`,
          ]
        : [],
    ),
    ...entriesOf(snapshot.tracks).flatMap(([id, entry]) =>
      isRecord(entry)
        ? Object.entries(entry).flatMap(([member, value]) => {
            const type = trackMembers.get(member)
            return type === undefined
              ? [
                  `tracks.${id}: ${member} is not read here: the viewer reads show, height`,
                ]
              : typeof value === type
                ? []
                : [
                    `tracks.${id}: ${member} is ${JSON.stringify(value)}, and ${member} is a ${type}, so nothing reads it`,
                  ]
          })
        : [
            `tracks.${id} is ${JSON.stringify(entry)}, and a tracks entry is {show, height}, so nothing reads it`,
          ],
    ),
  ]
}

/**
 * 11.x `rowTransform.filter` and `.sort`, `treeOrder` and `treeRoot` read
 * into `rows`, each where the snapshot writes no member in its place
 */
function rowsOf(snapshot: Record<string, unknown>) {
  const { filter, sort } = rowTransformOf(snapshot)
  const { treeOrder, treeRoot } = snapshot
  const written = isRecord(snapshot.rows) ? snapshot.rows : {}
  const writtenTree = isRecord(written.tree) ? written.tree : {}
  const tree = {
    ...(treeOrder === undefined ? {} : { order: treeOrder }),
    ...(treeRoot === undefined ? {} : { root: treeRoot }),
    ...writtenTree,
  }
  const rows = {
    ...(filter === undefined ? {} : { filter }),
    ...(sort === undefined ? {} : { sort }),
    ...written,
    ...(Object.keys(tree).length > 0 ? { tree } : {}),
  }
  return (snapshot.rows === undefined || isRecord(snapshot.rows)) &&
    Object.keys(rows).length > 0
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

/** the 11.x top-level keys that held the residue colors */
const residueKeys = [
  'residueColor',
  'bgColor',
  'colorSchemeName',
  'customColorScheme',
  'domainFill',
]

/**
 * 11.x `residueColor`, and the older `bgColor`, `colorSchemeName`,
 * `customColorScheme` and `domainFill`, read into `residues` where the
 * snapshot writes none. A `residueColor` member wins over the older key
 * holding it. The scale goes to `encoding.color` under `channel: "color"`,
 * to `encoding.fill` reading `letter` under `field: "residue"`, and to
 * `encoding.fill` reading `feature` under `field: "feature"`. A member left
 * out takes the 11.x default the host's `residues` stands for: a host whose
 * cells keep their residues read `field: "residue"`, and one coloring only the
 * letters `channel: "color"`.
 */
function liftResidues(snapshot: Record<string, unknown>, host: Residues) {
  const { bgColor, colorSchemeName, customColorScheme, domainFill } = snapshot
  const color = isRecord(snapshot.residueColor) ? snapshot.residueColor : {}
  const written = isRecord(color.scale) ? color.scale : {}
  const letters = isRecord(customColorScheme) ? customColorScheme : undefined
  const scheme = written.scheme ?? colorSchemeName
  const domain = written.domain ?? (letters && Object.keys(letters))
  const range = written.range ?? (letters && Object.values(letters))
  const scale: ResidueScale = {
    ...(typeof scheme === 'string' ? { scheme } : {}),
    ...(Array.isArray(domain) ? { domain: domain.filter(isString) } : {}),
    ...(Array.isArray(range) ? { range: range.filter(isString) } : {}),
  }
  const hostFill = host.encoding?.fill
  const hostChannel = host.encoding && !hostFill ? 'color' : 'fill'
  const hostField = hostFill?.field === 'letter' ? 'residue' : 'feature'
  const channel = color.channel ?? (bgColor === false ? 'color' : hostChannel)
  const field = color.field ?? (domainFill === false ? 'residue' : hostField)
  const object = (read: 'letter' | 'feature') => ({
    field: read,
    ...(Object.keys(scale).length > 0 ? { scale } : {}),
  })
  const lifts =
    Object.keys(color).length > 0 ||
    residueKeys.some(
      key => key !== 'residueColor' && snapshot[key] !== undefined,
    )
  const residues = normalResidues(
    {
      encoding:
        channel === 'color'
          ? { color: object('letter') }
          : { fill: object(field === 'residue' ? 'letter' : 'feature') },
    },
    host,
  )
  return snapshot.residues === undefined && lifts && residues !== host
    ? residues
    : undefined
}

/** the 13.0 path each 11.x `encodings` channel lifts to */
const channelPaths = new Map([
  ['tipLabel', 'labels.encoding.color'],
  ['rowLabel', 'labels.encoding.text'],
  ['rowTint', 'rows.color'],
  ['branch', 'branches.encoding.color'],
  ['nodePoint', 'nodes.encoding.color'],
  ['featureFill', 'encoding.color'],
  ['featureLabel', 'encoding.text'],
])

/** a boolean other than `fallback`, which 13.0 leaves out of the part */
function unlike(fallback: boolean) {
  return (value: unknown) =>
    typeof value === 'boolean' && value !== fallback ? value : undefined
}

/** an 11.x `labelsAlignRight` as the side it names, where that is not the host's */
function labelsSide(value: unknown, host: LiftHost) {
  const side = value ? 'right' : 'left'
  return typeof value === 'boolean' &&
    side !== (host.labels?.align ?? defaultLabelsAlign)
    ? side
    : undefined
}

/**
 * Each retired top-level setting, the release that spelled it, the 13.0 path
 * it lifts to, and its value there, undefined for a value the release did not
 * read or one at the part's default
 */
const settingPaths: [
  string,
  Release,
  string,
  (value: unknown, host: LiftHost) => unknown,
][] = [
  ['drawNodeBubbles', '11.x', 'nodes.show', unlike(true)],
  ['drawNodeLabels', '11.x', 'nodes.labels.show', unlike(false)],
  ['drawLabels', '11.x', 'labels.show', unlike(true)],
  ['drawTree', '11.x', 'branches.show', unlike(true)],
  ['showBranchLen', '11.x', 'branches.lengths', unlike(true)],
  ['showTreeOverview', '11.x', 'overview.show', unlike(false)],
  ['drawMsaLetters', '11.x', 'residues.letters.show', unlike(true)],
  [
    'overviewHeight',
    '11.x',
    'overview.height',
    value =>
      typeof value === 'number' && value !== defaultOverviewHeight
        ? value
        : undefined,
  ],
  ['labelsAlignRight', '11.x', 'labels.align', labelsSide],
  ['showDomainLegend', '12.x', 'legend.show', unlike(defaultLegendShown)],
]

/** a retired spelling, the 13.0 path it lifts to, and its value there */
interface PartLift {
  from: string
  release: Release
  to: string
  value: unknown
}

function valueAt(record: unknown, path: string) {
  return path
    .split('.')
    .reduce<unknown>(
      (value, key) => (isRecord(value) ? value[key] : undefined),
      record,
    )
}

function withValueAt(
  record: unknown,
  [key, ...rest]: readonly string[],
  value: unknown,
): unknown {
  const base = isRecord(record) ? record : {}
  return key === undefined
    ? value
    : { ...base, [key]: withValueAt(base[key], rest, value) }
}

/**
 * Each 11.x `encodings` entry and tree toggle as the part member it lifts
 * to, with a note on an entry naming no 11.x channel and on one repeating
 * the channel of an earlier entry, which the viewer reads in its place
 */
function partLifts(snapshot: Record<string, unknown>, host: LiftHost) {
  const entries: unknown[] = Array.isArray(snapshot.encodings)
    ? snapshot.encodings
    : []
  const first = new Map<string, number>()
  const lifts: PartLift[] = []
  const notes: string[] = []
  entries.forEach((entry, i) => {
    const channel = isRecord(entry) ? entry.channel : undefined
    const to =
      typeof channel === 'string' ? channelPaths.get(channel) : undefined
    const seen = typeof channel === 'string' ? first.get(channel) : undefined
    if (!isRecord(entry) || typeof channel !== 'string' || to === undefined) {
      notes.push(
        `encodings[${i}]: channel ${JSON.stringify(channel)} is not one of the 11.x channels ${[...channelPaths.keys()].join(', ')}, so nothing reads it`,
      )
    } else if (seen !== undefined) {
      notes.push(
        `encodings[${i}] repeats ${channel}, and the viewer reads encodings[${seen}]`,
      )
    } else {
      first.set(channel, i)
      const member = withoutMember(entry, 'channel')
      lifts.push({
        from: `encodings[${i}]`,
        release: '11.x',
        to,
        value: to.endsWith('.color') ? liftColor(member) : member,
      })
    }
  })
  for (const [from, release, to, read] of settingPaths) {
    const value = read(snapshot[from], host)
    if (value !== undefined) {
      lifts.push({ from, release, to, value })
    }
  }
  return {
    lifts: lifts.filter(({ to }) => valueAt(snapshot, to) === undefined),
    notes: [
      ...notes,
      ...lifts
        .filter(({ to }) => valueAt(snapshot, to) !== undefined)
        .map(
          ({ from, release, to }) =>
            `${from} is the ${release} spelling of ${to}, which the viewer reads in its place`,
        ),
    ],
  }
}

/** the top-level parts `lifts` write into, each over what `snapshot` holds */
function liftParts(snapshot: Record<string, unknown>, lifts: PartLift[]) {
  const parts: Record<string, unknown> = {}
  for (const { to, value } of lifts) {
    const [key = '', ...rest] = to.split('.')
    parts[key] = withValueAt(parts[key] ?? snapshot[key], rest, value)
  }
  return parts
}

/**
 * 11.x `subFeatureRows: true` read into `position: "pile"` on each mark that
 * writes no position, and the one mark over every feature written out where
 * `marks` is unset
 */
function pileMarks(snapshot: Spelled) {
  const marks: unknown[] | undefined = Array.isArray(snapshot.marks)
    ? snapshot.marks
    : undefined
  return snapshot.subFeatureRows === true
    ? {
        marks: (marks ?? [{ mark: 'features' }]).map(mark =>
          isRecord(mark) && mark.position === undefined
            ? { ...mark, position: 'pile' }
            : mark,
        ),
      }
    : {}
}

/**
 * The snapshot with each retired top-level key read into its 13.0 spelling and
 * left out, and `snapshotInput` naming what it wrote; the model's property
 * types lift each record and part
 */
export function liftSpellings(snapshot: unknown, host: LiftHost = {}) {
  return isRecord(snapshot) && !liftedSnapshots.has(snapshot)
    ? liftSnapshot(snapshot, host)
    : snapshot
}

/** each snapshot `liftSnapshot` returned, which a second lift returns as it is */
const liftedSnapshots = new WeakSet<object>()

/** a snapshot record with each retired top-level key read into its 13.0 spelling */
export function liftSnapshot(snapshot: Spelled, host: LiftHost) {
  const { lifts, notes } = partLifts(snapshot, host)
  const residues =
    snapshot.residues ??
    liftResidues(snapshot, host.residues ?? {}) ??
    (lifts.some(({ to }) => to.startsWith('residues.')) ? {} : undefined)
  const lifted = {
    ...Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !liftedKeys.has(key)),
    ),
    snapshotInput: snapshotInput(
      snapshot,
      [
        ...notes,
        ...colorShorthandNotes(snapshot.columnTracks),
        ...trackNotes(snapshot),
      ],
      lifts,
    ),
    ...pileMarks(snapshot),
    ...readTracks(snapshot),
    ...liftTracks(snapshot),
    ...rowsOf(snapshot),
    ...liftFacet(snapshot),
    ...liftScrollZoom(snapshot),
    ...(residues === undefined ? {} : { residues }),
  }
  const result = { ...lifted, ...liftParts(lifted, lifts) }
  liftedSnapshots.add(result)
  return result
}
