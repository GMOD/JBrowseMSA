import colorSchemes, { letterColorTable } from './colorSchemes.ts'
import { defaultColorSchemeName } from './constants.ts'
import { letterColors } from './scales.ts'

/**
 * A residue channel's scale. `scheme` names a built-in scheme, and `domain`
 * lists residue letters that take the `range` color at their own index. A
 * `domain` wins over `scheme` and leaves every letter it does not list
 * uncolored.
 */
export interface ResidueScale {
  scheme?: string
  domain?: string[]
  range?: string[]
}

/**
 * A residue channel's color object. `letter` colors by the residue letter
 * through `scale`. `feature`, which `fill` reads where `field` is left out,
 * gives each cell the color of the feature mark covering it and leaves a cell
 * no mark covers plain, and colors by the letter through `scale` while no
 * mark draws a feature. `color` reads the letter whatever its `field`.
 */
export interface ResidueChannel {
  field?: 'letter' | 'feature'
  scale?: ResidueScale
}

/**
 * The residues of the alignment. `encoding.fill` paints each cell and
 * `encoding.color` each letter, and `letters.show: false` leaves the letters
 * out. `encoding` left out is the host's default encoding, else `{fill: {}}`,
 * a fill reading `feature`. See docs/layers.md
 */
export interface Residues {
  encoding?: { fill?: ResidueChannel; color?: ResidueChannel }
  letters?: { show?: boolean }
}

export type ResidueChannelName = 'fill' | 'color'

type ResidueEncoding = NonNullable<Residues['encoding']>

export const defaultResidueEncoding: ResidueEncoding = { fill: {} }

/** the `field` each channel reads where it writes none */
const defaultFields = { fill: 'feature', color: 'letter' } as const

/** the channels `residues` draws: its `encoding`, else the host's, else the library's */
function encodingOf({ encoding }: Residues, host: Residues) {
  return encoding ?? host.encoding ?? defaultResidueEncoding
}

/** `letters` where it hides the letters, the one value it is written with */
function lettersOf({ letters }: Residues) {
  return letters?.show === false ? { letters: { show: false } } : {}
}

/** the scheme a channel naming none takes: the one a host's default `residues` names, else `maeditor` */
export function baseScheme({ encoding }: Residues) {
  return (
    encoding?.fill?.scale?.scheme ??
    encoding?.color?.scale?.scheme ??
    defaultColorSchemeName
  )
}

function resolveChannel(
  { scale = {} }: ResidueChannel,
  field: 'letter' | 'feature',
  base: string,
) {
  const scheme = scale.scheme ?? base
  const letters = scale.domain
    ? letterColors({ domain: scale.domain, range: scale.range })
    : undefined
  return {
    field,
    scheme,
    letters,
    dynamic: !letters && scheme.includes('dynamic') ? scheme : undefined,
  }
}

export type ResolvedResidueChannel = ReturnType<typeof resolveChannel>

/**
 * The color per residue letter of a channel: its `letters` where its scale
 * lists a `domain`, else the table its `scheme` names, the default one for a
 * name no table has
 */
export function letterTable({ letters, scheme }: ResolvedResidueChannel) {
  return letters
    ? letterColorTable(letters)
    : (colorSchemes[scheme] ?? colorSchemes[defaultColorSchemeName]!)
}

/**
 * Each channel of `residues` the renderers read, a channel naming no scheme
 * taking `base`. The letters' channel reads the letter whatever its `field`.
 */
export function resolveResidues(residues: Residues, host: Residues = {}) {
  const base = baseScheme(host)
  const { fill, color } = encodingOf(residues, host)
  return {
    fill:
      fill &&
      resolveChannel(
        fill,
        (fill.field ?? defaultFields.fill) === 'feature' ? 'feature' : 'letter',
        base,
      ),
    color: color && resolveChannel(color, 'letter', base),
  }
}

/**
 * `residues` with `scale` on the channel the cells take, else on the letters'
 * where only `color` is written, keeping the channel's `field`
 */
export function residuesWithScale(
  residues: Residues,
  scale: ResidueScale,
  host: Residues = {},
) {
  const encoding = encodingOf(residues, host)
  const { fill, color } = encoding
  return {
    ...lettersOf(residues),
    encoding:
      !fill && color
        ? { color: { ...color, scale } }
        : { ...encoding, fill: { ...fill, scale } },
  }
}

/** a channel with a `field` its channel reads by default left out, and a scale naming only `base` */
function normalChannel(
  channel: ResidueChannel,
  name: ResidueChannelName,
  base: string,
) {
  const { field, scale } = channel
  const keys = Object.keys(scale ?? {})
  const baseScale =
    keys.length === 0 || (keys.length === 1 && scale?.scheme === base)
  return {
    ...(field === undefined || field === defaultFields[name] ? {} : { field }),
    ...(baseScale ? {} : { scale }),
  }
}

function normalEncoding(residues: Residues, host: Residues, base: string) {
  const { fill, color } = encodingOf(residues, host)
  return {
    ...(fill ? { fill: normalChannel(fill, 'fill', base) } : {}),
    ...(color ? { color: normalChannel(color, 'color', base) } : {}),
  }
}

/**
 * `residues` as a snapshot keeps it: a `field` its channel reads by default
 * and a scale naming only the scheme a channel takes by default left out,
 * `encoding` left out where it draws as the host's does, and `host`, the
 * default `residues`, where the two draw the same
 */
export function normalResidues(residues: Residues, host: Residues) {
  const base = baseScheme(host)
  const encoding = normalEncoding(residues, host, base)
  const hostEncoding = normalEncoding(host, host, base)
  const normal = {
    ...(JSON.stringify(encoding) === JSON.stringify(hostEncoding)
      ? {}
      : { encoding }),
    ...lettersOf(residues),
  }
  const hostNormal = lettersOf(host)
  return JSON.stringify(normal) === JSON.stringify(hostNormal) ? host : normal
}

/** which of the residues and the feature marks color the cells */
export type CellsFilledBy = 'residues' | 'marks' | 'none'

/**
 * what `residues` asks to fill the cells: `marks` for a `fill` reading
 * `feature`, `residues` for one reading `letter`, and `none` where `color`
 * alone is written
 */
export function requestedCellsFilledBy(
  residues: Residues,
  host: Residues = {},
): CellsFilledBy {
  const { fill } = encodingOf(residues, host)
  return fill
    ? (fill.field ?? defaultFields.fill) === 'letter'
      ? 'residues'
      : 'marks'
    : 'none'
}

/**
 * `residues` with the cells handed to `by`, keeping the scale in effect and
 * a letters' channel written beside the cells': `marks` writes `fill` reading
 * `feature`, `residues` writes `fill` reading `letter`, and `none` moves the
 * cells' scale to the letters
 */
export function residuesFilledBy(
  residues: Residues,
  by: CellsFilledBy,
  host: Residues = {},
) {
  const { fill, color } = encodingOf(residues, host)
  const scale = (fill ?? color)?.scale
  const scaled: ResidueChannel = scale ? { scale } : {}
  const byLetter: ResidueChannel = { field: 'letter', ...scaled }
  return {
    ...lettersOf(residues),
    encoding:
      by === 'none'
        ? { color: scaled }
        : {
            ...(fill && color ? { color } : {}),
            fill: by === 'marks' ? scaled : byLetter,
          },
  }
}

/** a note on each residue channel whose `scale.scheme` names no scheme, which draws the default one */
export function residueSchemeWarnings({ encoding }: Residues) {
  const channels: [ResidueChannelName, ResidueChannel | undefined][] = [
    ['fill', encoding?.fill],
    ['color', encoding?.color],
  ]
  return channels.flatMap(([name, channel]) => {
    const scheme = channel?.scale?.scheme
    return scheme === undefined || Object.hasOwn(colorSchemes, scheme)
      ? []
      : [
          `residues.encoding.${name}.scale: scheme ${JSON.stringify(scheme)} is none of ${Object.keys(colorSchemes).join(', ')}, so it draws ${defaultColorSchemeName}`,
        ]
  })
}
