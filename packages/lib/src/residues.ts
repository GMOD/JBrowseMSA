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

/** a residue channel's color object: the letter through `scale` */
export interface ResidueChannel {
  field: 'letter'
  scale?: ResidueScale
}

/**
 * The residues of the alignment. `encoding.fill` paints each cell and
 * `encoding.color` each letter. With `encoding` left out, the cells take the
 * default scheme while no feature mark draws a feature, and the marks take
 * them while one does. See docs/layers.md
 */
export interface Residues {
  encoding?: { fill?: ResidueChannel; color?: ResidueChannel }
}

export type ResidueChannelName = 'fill' | 'color'

type ResidueEncoding = NonNullable<Residues['encoding']>

const letterChannel: ResidueChannel = { field: 'letter' }

const impliedEncoding: ResidueEncoding = { fill: letterChannel }

function resolveChannel({ scale = {} }: ResidueChannel) {
  const scheme = scale.scheme ?? defaultColorSchemeName
  const letters = scale.domain
    ? letterColors({ domain: scale.domain, range: scale.range })
    : undefined
  return {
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
 * Each channel of `residues` the renderers read, and `yields`, true where
 * `encoding` is left out, which hands the cells to the feature marks while
 * one draws a feature
 */
export function resolveResidues({ encoding }: Residues) {
  const { fill, color } = encoding ?? impliedEncoding
  return {
    fill: fill && resolveChannel(fill),
    color: color && resolveChannel(color),
    yields: encoding === undefined,
  }
}

/**
 * `residues` with `scale` on the channel the cells take, else on the letters'
 * where only `color` is written, writing `fill` where `encoding` is left out
 */
export function residuesWithScale(residues: Residues, scale: ResidueScale) {
  const { fill, color } = residues.encoding ?? {}
  const channel: ResidueChannel = { field: 'letter', scale }
  return {
    encoding:
      !fill && color
        ? { color: channel }
        : { ...residues.encoding, fill: channel },
  }
}

/** which of the residues and the feature marks color the cells */
export type CellsFilledBy = 'residues' | 'marks' | 'none'

/**
 * `residues` with the cells handed to `by`: `marks` leaves `encoding` out,
 * `none` moves the cells' color object to the letters, and `residues` moves
 * the letters' color object to the cells, or writes the default one
 */
export function residuesFilledBy(residues: Residues, by: CellsFilledBy) {
  const { fill, color } = residues.encoding ?? {}
  return by === 'marks'
    ? {}
    : by === 'none'
      ? { encoding: { color: fill ?? color ?? letterChannel } }
      : {
          encoding: fill ? residues.encoding : { fill: color ?? letterChannel },
        }
}
