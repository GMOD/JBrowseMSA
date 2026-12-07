function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** a member of a record the viewer does not read, and why */
export interface UnreadMember {
  member: string
  message: string
}

/** a retired member's 13.0 spelling, and the release that spelled it so */
export interface Retired {
  to: string
  release: '11.x' | '12.x'
}

export function from11(to: string): Retired {
  return { to, release: '11.x' }
}

export function from12(to: string): Retired {
  return { to, release: '12.x' }
}

/**
 * Each member of `record` outside `known` that holds a value. A member
 * `retired` maps to a 13.0 spelling names that spelling, since a snapshot
 * lifts only the record that writes the old one alone.
 */
export function unreadMembers(
  record: unknown,
  known: readonly string[],
  retired: Readonly<Record<string, Retired>> = {},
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
                : `${prefix}${member} is the ${spelled.release} spelling of ${spelled.to}, which the viewer reads in its place`,
          }
        })
    : []
}

const retiredRecordMembers = { kind: from11('mark') }

const retiredChannels = { fill: from11('encoding.color') }

const retiredPanelMembers = { ...retiredRecordMembers, header: from11('name') }

const retiredTrackMembers = {
  ...retiredRecordMembers,
  color: from12('encoding.color.value'),
  data: from11('values'),
}

const panelMembers: Readonly<
  Record<
    string,
    { members: string[]; channels: string[]; retired?: Record<string, Retired> }
  >
> = {
  rect: { members: ['width', 'name'], channels: ['color'] },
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
  },
  bar: { members: ['width', 'name'], channels: ['x', 'color'] },
  point: {
    members: ['width', 'name'],
    channels: ['x', 'color', 'size'],
    retired: { size: from11('encoding.size') },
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

const colorMembers = ['field', 'value', 'name', 'scale', 'legend']

/** each unread member of an alignment mark and of its `encoding` */
export function unreadMarkMembers(mark: unknown) {
  return [
    ...unreadMembers(mark, ['mark', 'filter', 'encoding', 'position'], {
      ...retiredRecordMembers,
      height: from12('mark.height'),
    }),
    ...unreadMembers(
      isRecord(mark) && isRecord(mark.mark) ? mark.mark : undefined,
      ['type', 'height'],
      {},
      'mark.',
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
  retired: Readonly<Record<string, Retired>>,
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

function withoutX({ x: _, ...rest }: Record<string, unknown>) {
  return rest
}

const coordinateSystems = ['alignment', 'sequence']

const xValues = ['column', 'position']

/**
 * Why a features panel's `coordinates` or `x` draws other than it says: a
 * `coordinates` naming no system, which draws in `sequence`, an 11.x `x`
 * beside `coordinates`, and an `x` value 11.x never read
 */
function coordinatesLines({ coordinates, x }: Record<string, unknown>) {
  return [
    ...(coordinates === undefined || isOneOf(coordinates, coordinateSystems)
      ? []
      : [
          `coordinates is ${JSON.stringify(coordinates)}, and a features panel's coordinates is ${coordinateSystems.join(' or ')}, so it draws in sequence`,
        ]),
    ...(x === undefined
      ? []
      : isOneOf(x, xValues)
        ? [
            'x is the 11.x spelling of coordinates, which the viewer reads in its place',
          ]
        : [
            `x is ${JSON.stringify(x)}, which is not read: a features panel names its coordinates as ${coordinateSystems.join(' or ')}`,
          ]),
  ]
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
      ? [
          ...recordLines(
            mark === 'features' && isRecord(panel) ? withoutX(panel) : panel,
            path,
            ['mark', 'encoding', ...read.members],
            read.channels,
            { ...retiredPanelMembers, ...read.retired },
          ),
          ...(mark === 'features' && isRecord(panel)
            ? coordinatesLines(panel).map(line => `${path}: ${line}`)
            : []),
        ]
      : [
          `${path}: mark is ${JSON.stringify(mark)}, and a row panel is one of ${Object.keys(panelMembers).join(', ')}`,
        ]
  })
}

/** a column track's `encoding.color.field`, which its own values stand in for */
function trackFieldLines(track: unknown) {
  const encoding = isRecord(track) ? track.encoding : undefined
  const color = isRecord(encoding) ? encoding.color : undefined
  return isRecord(color) && color.field !== undefined
    ? [
        "encoding.color.field is not read here: a column track's color reads the track's own values",
      ]
    : []
}

/** the members of each `columnTracks` record no track reads */
export function columnTrackWarnings(tracks: readonly unknown[]) {
  return tracks.flatMap((track, i) => [
    ...recordLines(
      track,
      `columnTracks[${i}]`,
      trackMembers,
      trackChannels,
      retiredTrackMembers,
    ),
    ...trackFieldLines(track).map(line => `columnTracks[${i}]: ${line}`),
  ])
}

const residueChannelMembers = ['field', 'scale']

const residueScaleMembers = ['scheme', 'domain', 'range']

/** each member of a part's object, by its path, that the part reads */
const partMembers: Readonly<Record<string, readonly string[]>> = {
  labels: ['show', 'align', 'encoding'],
  'labels.encoding': ['color', 'text'],
  'labels.encoding.color': colorMembers,
  'labels.encoding.text': ['field'],
  rows: ['filter', 'sort', 'color', 'tree'],
  'rows.tree': ['order', 'root'],
  'rows.color': colorMembers,
  facet: ['field', 'sort', 'labelDirection'],
  overview: ['show', 'height'],
  legend: ['show'],
  branches: ['show', 'lengths', 'encoding'],
  'branches.encoding': ['color'],
  'branches.encoding.color': colorMembers,
  nodes: ['show', 'labels', 'encoding'],
  'nodes.labels': ['show'],
  'nodes.encoding': ['color'],
  'nodes.encoding.color': colorMembers,
  encoding: ['color', 'text'],
  'encoding.color': colorMembers,
  'encoding.text': ['field'],
  residues: ['encoding', 'letters'],
  'residues.letters': ['show'],
  'residues.encoding': ['fill', 'color'],
  'residues.encoding.fill': residueChannelMembers,
  'residues.encoding.fill.scale': residueScaleMembers,
  'residues.encoding.color': residueChannelMembers,
  'residues.encoding.color.scale': residueScaleMembers,
}

function partAt(parts: Readonly<Record<string, unknown>>, path: string) {
  const [part = '', ...rest] = path.split('.')
  return rest.reduce<unknown>(
    (value, key) => (isRecord(value) ? value[key] : undefined),
    parts[part],
  )
}

/** a member type a part reads, and how a notice spells it */
interface MemberType {
  reads: (value: unknown) => boolean
  is: string
}

const aBoolean: MemberType = {
  reads: value => typeof value === 'boolean',
  is: 'true or false',
}

const aNumber: MemberType = {
  reads: value => typeof value === 'number' && Number.isFinite(value),
  is: 'a number',
}

const aSide: MemberType = {
  reads: value => value === 'left' || value === 'right',
  is: '"left" or "right"',
}

const aDirection: MemberType = {
  reads: value => value === 'up',
  is: '"up"',
}

const aString: MemberType = {
  reads: value => typeof value === 'string' && value !== '',
  is: 'a field name',
}

/** each part member read by its type, which another type leaves at the default */
const partMemberTypes: Readonly<
  Record<string, Readonly<Record<string, MemberType>>>
> = {
  labels: { show: aBoolean, align: aSide },
  branches: { show: aBoolean, lengths: aBoolean },
  nodes: { show: aBoolean },
  'nodes.labels': { show: aBoolean },
  overview: { show: aBoolean, height: aNumber },
  legend: { show: aBoolean },
  residues: {},
  'residues.letters': { show: aBoolean },
  encoding: {},
  facet: { field: aString, labelDirection: aDirection },
}

/** a part or member of the wrong type, which the viewer reads as its default */
function partTypeLines(path: string, record: unknown) {
  const members = partMemberTypes[path] ?? {}
  return isRecord(record)
    ? Object.entries(members).flatMap(([member, type]) => {
        const value = record[member]
        return value === undefined || type.reads(value)
          ? []
          : [
              `${path}: ${member} is ${JSON.stringify(value)}, and ${member} is ${type.is}, so the viewer reads the default`,
            ]
      })
    : record === undefined
      ? []
      : [
          `${path} is ${JSON.stringify(record)}, and ${path} is an object, so the viewer reads the default`,
        ]
}

/**
 * The members of the `labels`, `branches`, `nodes`, `overview`, `legend`,
 * `residues` and top-level `encoding` parts, of `rows`, `rows.tree`,
 * `rows.color` and `facet`, that the viewer does not read, and a part or
 * member of the wrong type, which reads as its default
 */
export function partWarnings(parts: Readonly<Record<string, unknown>>) {
  return [
    ...Object.entries(partMembers).flatMap(([path, known]) =>
      unreadMembers(partAt(parts, path), known).map(
        ({ message }) => `${path}: ${message}`,
      ),
    ),
    ...Object.keys(partMemberTypes).flatMap(path =>
      partTypeLines(path, partAt(parts, path)),
    ),
  ]
}

const residueFields = { fill: ['letter', 'feature'], color: ['letter'] }

/** a residue channel's `field` it does not read, which reads as `letter` */
export function residueFieldWarnings(residues: unknown) {
  const encoding = isRecord(residues) ? residues.encoding : undefined
  return Object.entries(residueFields).flatMap(([channel, fields]) => {
    const color = isRecord(encoding) ? encoding[channel] : undefined
    const field = isRecord(color) ? color.field : undefined
    return field === undefined || isOneOf(field, fields)
      ? []
      : [
          `residues.encoding.${channel}: field is ${JSON.stringify(field)}, and ${channel} reads ${fields.join(' or ')}, so it reads letter`,
        ]
  })
}

const cladeMembers = [
  'mrca',
  'range',
  'tips',
  'mark',
  'op',
  'color',
  'label',
  'labelDirection',
]

const cladeMarks = ['band', 'bracket']

const cladeOps = ['collapse', 'focus', 'rotate']

function isOneOf(value: unknown, values: readonly string[]) {
  return typeof value === 'string' && values.includes(value)
}

/** why a clade's `mark` or `op` draws nothing, if it does not */
function cladeValueLines(clade: Record<string, unknown>) {
  const { mark, op, labelDirection } = clade
  return [
    ...(mark === undefined || isOneOf(mark, cladeMarks)
      ? []
      : [
          isOneOf(mark, cladeOps)
            ? `mark ${JSON.stringify(mark)} is the 11.x spelling of op, which the viewer reads in its place`
            : `mark is ${JSON.stringify(mark)}, and a clade's mark is one of ${cladeMarks.join(', ')}`,
        ]),
    ...(op === undefined || isOneOf(op, cladeOps)
      ? []
      : [
          `op is ${JSON.stringify(op)}, and a clade's op is one of ${cladeOps.join(', ')}`,
        ]),
    ...(labelDirection === undefined || aDirection.reads(labelDirection)
      ? []
      : [
          `labelDirection is ${JSON.stringify(labelDirection)}, and labelDirection is ${aDirection.is}, so the label reads as if it were unset`,
        ]),
    ...(op !== undefined && clade.mrca === undefined
      ? ['op needs mrca, so a range record takes only a mark']
      : []),
  ]
}

/** the members of each `clades` record the viewer does not read, and a mark or op it does not draw */
export function cladeWarnings(clades: readonly unknown[]) {
  return clades.flatMap((clade, i) =>
    [
      ...unreadMembers(clade, cladeMembers).map(({ message }) => message),
      ...(isRecord(clade) ? cladeValueLines(clade) : []),
    ].map(line => `clades[${i}]: ${line}`),
  )
}
