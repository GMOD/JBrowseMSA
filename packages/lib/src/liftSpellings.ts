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
  list: readonly T[] | undefined,
  lift: (record: T) => T,
) {
  return list?.map(record => (isRecord(record) ? lift(record) : record))
}

export interface SpelledSnapshot {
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
        ...(snapshot.encodings
          ? { encodings: liftList(snapshot.encodings, liftColor) }
          : {}),
        ...(snapshot.rowPanels
          ? { rowPanels: liftList(snapshot.rowPanels, liftEncoding) }
          : {}),
        ...(snapshot.columnTracks
          ? { columnTracks: liftList(snapshot.columnTracks, liftEncoding) }
          : {}),
        ...(snapshot.marks
          ? { marks: liftList(snapshot.marks, liftEncoding) }
          : {}),
      }
    : snapshot
}
