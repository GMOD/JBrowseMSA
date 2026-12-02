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
 * through `scale`. `feature`, read on `fill`, gives each cell the color of
 * the feature mark covering it and leaves a cell no mark covers plain, and
 * colors by the letter through `scale` while no mark draws a feature.
 */
export interface ResidueChannel {
  field: 'letter' | 'feature'
  scale?: ResidueScale
}

/**
 * The residues of the alignment. `encoding.fill` paints each cell and
 * `encoding.color` each letter, and `letters.show: false` leaves the letters
 * out. `encoding` left out is the host's default encoding, else
 * `{fill: {field: "feature"}}`. See docs/layers.md
 */
export interface Residues {
  encoding?: { fill?: ResidueChannel; color?: ResidueChannel }
  letters?: { show?: boolean }
}

export type ResidueChannelName = 'fill' | 'color'

type ResidueEncoding = NonNullable<Residues['encoding']>

export const defaultResidueEncoding: ResidueEncoding = {
  fill: { field: 'feature' },
}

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
  field: ResidueChannel['field'],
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
        fill.field === 'feature' ? 'feature' : 'letter',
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
        : { ...encoding, fill: { field: fill?.field ?? 'feature', scale } },
  }
}

function withoutBaseScale(channel: ResidueChannel, base: string) {
  const { scale, ...rest } = channel
  const keys = Object.keys(scale ?? {})
  return keys.length === 0 || (keys.length === 1 && scale?.scheme === base)
    ? rest
    : channel
}

function normalEncoding(residues: Residues, host: Residues, base: string) {
  const { fill, color } = encodingOf(residues, host)
  return {
    ...(fill ? { fill: withoutBaseScale(fill, base) } : {}),
    ...(color ? { color: withoutBaseScale(color, base) } : {}),
  }
}

/**
 * `residues` as a snapshot keeps it: a scale naming only the scheme a
 * channel takes by default left out, and `host`, the default `residues`,
 * where the two draw the same
 */
export function normalResidues(residues: Residues, host: Residues) {
  const base = baseScheme(host)
  const normal = {
    encoding: normalEncoding(residues, host, base),
    ...lettersOf(residues),
  }
  const hostNormal = {
    encoding: normalEncoding(host, host, base),
    ...lettersOf(host),
  }
  return JSON.stringify(normal) === JSON.stringify(hostNormal) ? host : normal
}

/** which of the residues and the feature marks color the cells */
export type CellsFilledBy = 'residues' | 'marks' | 'none'

/**
 * `residues` with the cells handed to `by`, keeping the scale in effect:
 * `marks` writes `fill` reading `feature`, `residues` writes `fill` reading
 * `letter`, and `none` moves the cells' scale to the letters
 */
export function residuesFilledBy(
  residues: Residues,
  by: CellsFilledBy,
  host: Residues = {},
) {
  const { fill, color } = encodingOf(residues, host)
  const scale = (fill ?? color)?.scale
  const channel = (field: ResidueChannel['field']) => ({
    field,
    ...(scale ? { scale } : {}),
  })
  return {
    ...lettersOf(residues),
    encoding:
      by === 'none'
        ? { color: channel('letter') }
        : { fill: channel(by === 'marks' ? 'feature' : 'letter') },
  }
}
