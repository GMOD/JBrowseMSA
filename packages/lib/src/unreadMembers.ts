function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** a member of a record the viewer does not read, and why */
export interface UnreadMember {
  member: string
  message: string
}

/**
 * Each member of `record` outside `known` that holds a value. A member
 * `retired` maps to a 12.0 spelling names that spelling, since a snapshot
 * lifts only the record that writes the old one alone.
 */
export function unreadMembers(
  record: unknown,
  known: readonly string[],
  retired: Readonly<Record<string, string>> = {},
  prefix = '',
): UnreadMember[] {
  return isRecord(record)
    ? Object.entries(record)
        .filter(
          ([member, value]) => value !== undefined && !known.includes(member),
        )
        .map(([member]) => {
          const spelled = retired[member]
          return {
            member: `${prefix}${member}`,
            message:
              spelled === undefined
                ? `${prefix}${member} is not read here: the viewer reads ${known.map(m => `${prefix}${m}`).join(', ')}`
                : `${prefix}${member} is the 11.x spelling of ${spelled}, which the viewer reads in its place`,
          }
        })
    : []
}

const retiredRecordMembers = { kind: 'mark' }

const retiredChannels = { fill: 'encoding.color' }

const retiredPanelMembers = { ...retiredRecordMembers, header: 'name' }

const retiredTrackMembers = {
  ...retiredRecordMembers,
  color: 'encoding.color.value',
  data: 'values',
}

const panelMembers: Readonly<
  Record<
    string,
    { members: string[]; channels: string[]; retired?: Record<string, string> }
  >
> = {
  strip: { members: ['width', 'name'], channels: ['color'] },
  features: {
    members: [
      'coordinates',
      'width',
      'name',
      'filter',
      'transform',
      'position',
    ],
    channels: ['color', 'text'],
    retired: { x: 'coordinates' },
  },
  bar: { members: ['width', 'name'], channels: ['x', 'color'] },
  point: {
    members: ['width', 'name'],
    channels: ['x', 'color', 'size'],
    retired: { size: 'encoding.size' },
  },
  text: { members: ['width', 'name'], channels: ['text', 'color'] },
}

const trackMembers = [
  'id',
  'name',
  'mark',
  'values',
  'arcs',
  'features',
  'encoding',
  'position',
  'row',
  'height',
]

const trackChannels = ['color', 'y', 'text']

const encodingMembers = ['channel', 'field', 'value', 'scale', 'legend']

/** each unread member of an alignment mark and of its `encoding` */
export function unreadMarkMembers(mark: unknown) {
  return [
    ...unreadMembers(
      mark,
      ['mark', 'filter', 'encoding', 'height'],
      retiredRecordMembers,
    ),
    ...unreadMembers(
      isRecord(mark) ? mark.encoding : undefined,
      ['color', 'text'],
      retiredChannels,
      'encoding.',
    ),
  ]
}

/** each unread member of a record and of its `encoding`, as `record: message` lines */
function recordLines(
  record: unknown,
  path: string,
  members: readonly string[],
  channels: readonly string[],
  retired: Readonly<Record<string, string>>,
) {
  return [
    ...unreadMembers(record, members, retired),
    ...unreadMembers(
      isRecord(record) ? record.encoding : undefined,
      channels,
      retiredChannels,
      'encoding.',
    ),
  ].map(({ message }) => `${path}: ${message}`)
}

/**
 * The members of each `rowPanels` record its mark does not read, and a mark
 * no row panel draws
 */
export function rowPanelWarnings(panels: readonly unknown[]) {
  return panels.flatMap((panel, i) => {
    const path = `rowPanels[${i}]`
    const mark = isRecord(panel) ? panel.mark : undefined
    const read =
      typeof mark === 'string' && Object.hasOwn(panelMembers, mark)
        ? panelMembers[mark]
        : undefined
    return read
      ? recordLines(
          panel,
          path,
          ['mark', 'encoding', ...read.members],
          read.channels,
          { ...retiredPanelMembers, ...read.retired },
        )
      : [
          `${path}: mark is ${JSON.stringify(mark)}, and a row panel is one of ${Object.keys(panelMembers).join(', ')}`,
        ]
  })
}

/** the members of each `columnTracks` record no track reads */
export function columnTrackWarnings(tracks: readonly unknown[]) {
  return tracks.flatMap((track, i) =>
    recordLines(
      track,
      `columnTracks[${i}]`,
      trackMembers,
      trackChannels,
      retiredTrackMembers,
    ),
  )
}

/** the members of each `encodings` record no channel reads */
export function encodingWarnings(encodings: readonly unknown[]) {
  return encodings.flatMap((encoding, i) =>
    unreadMembers(encoding, encodingMembers).map(
      ({ message }) => `encodings[${i}]: ${message}`,
    ),
  )
}
