// The combinations of a color object's members that no single member can
// refuse, and their messages, copied from jbrowse-components
// packages/core/src/util/colorScale.ts (`colorProblems`, `scaleEndProblems`),
// which no @jbrowse/core release the plugin's hosts run ships.

import { colord, extend } from 'colord'
import namesPlugin from 'colord/plugins/names'

import { rampSchemes, isRampScheme } from './colorRamp.ts'
import { namedPalettes, paletteNamed } from './ggplotPalettes.ts'
import {
  cssColorOf,
  fieldChannel,
  missingColor,
  scaleKind,
} from './scales.ts'
import { from11, unreadMembers } from './unreadMembers.ts'

import type { ColorSpec } from './scales.ts'
import type { ValueChannel } from './types.ts'

/** A combination of a color object's members the viewer cannot draw as written. */
export interface ScaleProblem {
  rule:
    | 'scale-type'
    | 'threshold-cuts'
    | 'threshold-range'
    | 'ramp-domain'
    | 'ramp-range'
    | 'domain-ends'
    | 'domain-quantile'
    | 'log-floor'
    | 'names-domain'
    | 'unknown-scheme'
    | 'identity-colors'
    | 'unknown-scale'
    | 'unknown-domain'
    | 'invalid-scale'
    | 'invalid-color'
    | 'value-beside-field'
    | 'name-beside-field'
    | 'unread-member'
  /** the member to look at, relative to the color object */
  slot: string
  message: string
}

/**
 * A problem with one record's color object. `record` is where the record sits
 * in the snapshot, such as `rows.color` or `rowPanels[2].encoding.color`.
 */
export interface RecordScaleProblem extends ScaleProblem {
  record: string
}

/** a problem as one line, `rows.color.scale.domainMax: ...` */
export function problemLine({
  record,
  slot,
  message,
}: Pick<RecordScaleProblem, 'record' | 'slot' | 'message'>) {
  return `${record}.${slot}: ${message}`
}

const palettes = ['hue', ...Object.keys(namedPalettes)]

extend([namesPlugin])

/** a color as lower-case hex, or its text where it names no color */
function hexOf(color: string) {
  const parsed = colord(cssColorOf(color))
  return parsed.isValid() ? parsed.toHex() : color.trim().toLowerCase()
}

const scaleMembers = [
  'type',
  'domain',
  'range',
  'scheme',
  'domainMin',
  'domainMax',
  'domainMid',
  'domainQuantile',
  'reverse',
  'names',
  'unknown',
  'invalid',
]

const legendMembers = ['title', 'invalid']

/** the members of a color object's `scale` and `legend` the viewer reads none of */
function unreadColorMembers({ scale, legend }: ColorSpec): ScaleProblem[] {
  return [
    ...unreadMembers(scale, scaleMembers, {}, 'scale.'),
    ...unreadMembers(
      legend,
      legendMembers,
      { labels: from11('scale.names'), missingLabel: from11('legend.invalid') },
      'legend.',
    ),
  ].map(({ member, message }) => ({
    rule: 'unread-member',
    slot: member,
    message,
  }))
}

function schemeProblems(
  scheme: string | undefined,
  ordinal: boolean,
): ScaleProblem[] {
  return scheme === undefined ||
    (ordinal
      ? scheme === 'hue' || scheme === 'ggplot' || !!paletteNamed(scheme)
      : isRampScheme(scheme))
    ? []
    : [
        {
          rule: 'unknown-scheme',
          slot: 'scale.scheme',
          message: ordinal
            ? `an ordinal scale takes the palettes ${palettes.join(', ')}, and "${scheme}" is ${isRampScheme(scheme) ? 'a ramp, which a linear, log or threshold scale samples' : 'none of them'}, so the scale draws the hue palette`
            : `a linear, log or threshold scale takes the ramps ${rampSchemes.join(', ')}, and "${scheme}" is none of them, so the scale samples viridis`,
        },
      ]
}

/**
 * What a ramp's ends say together that neither can refuse alone: a
 * `domainMax` below its `domainMin`, a quantile outside 0.5 to 1, and a log
 * scale's `domainMin` at or below 0
 */
function scaleEndProblems(
  { scale }: ColorSpec,
  reversible = true,
): ScaleProblem[] {
  const { type, domainMin, domainMax, domainQuantile } = scale ?? {}
  return [
    ...(type === 'log' && domainMin !== undefined && domainMin <= 0
      ? [
          {
            rule: 'log-floor' as const,
            slot: 'scale.domainMin',
            message: `a log scale has no ${domainMin}: the end floors to a positive value, so leave domainMin unset to follow the data or pin it above 0`,
          },
        ]
      : []),
    ...(domainMin !== undefined &&
    domainMax !== undefined &&
    domainMin > domainMax
      ? [
          {
            rule: 'domain-ends' as const,
            slot: 'scale.domainMax',
            message: reversible
              ? 'domainMax is below domainMin: the scale spans the two in order either way, and reverse is what turns it round'
              : 'domainMax is below domainMin: the scale spans the two in order either way',
          },
        ]
      : []),
    ...(domainQuantile !== undefined &&
    !(domainQuantile >= 0.5 && domainQuantile <= 1)
      ? [
          {
            rule: 'domain-quantile' as const,
            slot: 'scale.domainQuantile',
            message:
              'domainQuantile is a fraction from 0.5 to 1, not a percent: 1 follows the extremes and 0.99 clips the outermost 1% at each end; above 1 reads as 1 and below 0.5 as 0.5',
          },
        ]
      : []),
  ]
}

/**
 * What a color object's members say together that no single member can
 * refuse. The viewer draws what it can, lists these as `scaleProblems` and
 * notes the first in the scale's legend.
 */
export function colorProblems(spec: ColorSpec): ScaleProblem[] {
  const { scale } = spec
  const kind = scaleKind(scale)
  const domain = scale?.domain ?? []
  const range = scale?.range ?? []
  const names = scale?.names ?? []
  const { unknown, invalid } = scale ?? {}
  const problems: ScaleProblem[] = []
  if (scale?.type !== undefined && scale.type !== kind) {
    problems.push({
      rule: 'scale-type',
      slot: 'scale.type',
      message: `"${String(scale.type)}" is no scale type: ordinal, linear, log, threshold and identity are, and the scale reads as ordinal`,
    })
  }
  if (kind === 'threshold') {
    if (
      domain.some(
        (cut, i) =>
          cut === '' ||
          !Number.isFinite(Number(cut)) ||
          Number(cut) <= Number(domain[i - 1]),
      )
    ) {
      problems.push({
        rule: 'threshold-cuts',
        slot: 'scale.domain',
        message:
          'threshold cuts are distinct numbers, read in ascending order, with the range running from the lowest interval; a repeated cut leaves an interval no value falls in',
      })
    }
    if (
      domain.length > 0 &&
      range.length > 0 &&
      range.length !== domain.length + 1
    ) {
      problems.push({
        rule: 'threshold-range',
        slot: 'scale.range',
        message: `${domain.length} threshold ${domain.length === 1 ? 'cut makes' : 'cuts make'} ${domain.length + 1} intervals, one color each, and range lists ${range.length}: a missing color samples the scheme, else viridis, and an extra one is never read`,
      })
    }
  }
  if (kind === 'linear' || kind === 'log') {
    if (domain.length > 0) {
      problems.push({
        rule: 'ramp-domain',
        slot: 'scale.domain',
        message:
          "a linear or log scale reads no domain, which is an ordinal scale's order and a threshold scale's cuts; a ramp's ends are domainMin and domainMax",
      })
    }
    if (range.length === 1) {
      problems.push({
        rule: 'ramp-range',
        slot: 'scale.range',
        message:
          'a linear or log ramp runs between at least two colors, and one paints every value alike',
      })
    }
    problems.push(...scaleEndProblems(spec))
  }
  if (
    kind === 'identity' &&
    (range.length > 0 || scale?.scheme !== undefined)
  ) {
    problems.push({
      rule: 'identity-colors',
      slot: range.length > 0 ? 'scale.range' : 'scale.scheme',
      message:
        'an identity scale paints each value as the color it names and reads no range or scheme; domain lists the colors its legend names',
    })
  }
  const ramp = kind === 'linear' || kind === 'log'
  const named =
    kind === 'ordinal' || kind === 'identity'
      ? domain.length
      : kind === 'threshold'
        ? domain.length + 1
        : 2
  if (ramp ? names.length > 2 : names.length > 0 && names.length !== named) {
    const what =
      kind === 'ordinal' ? 'value' : kind === 'identity' ? 'color' : 'interval'
    problems.push({
      rule: 'names-domain',
      slot: 'scale.names',
      message: ramp
        ? `scale.names gives a ramp's two ends their names in the legend, domainMin's then domainMax's, and ${names.length} names meet 2 ends: a name past them names nothing, since a ramp names no middle`
        : `scale.names gives each ${what} its name in the legend, and ${names.length} ${names.length === 1 ? 'name meets' : 'names meet'} ${named} ${named === 1 ? what : `${what}s`}`,
    })
  }
  if (unknown !== undefined) {
    if (kind !== 'ordinal') {
      problems.push({
        rule: 'unknown-scale',
        slot: 'scale.unknown',
        message:
          "unknown paints the values an ordinal scale's domain leaves out, and this color paints through no ordinal scale",
      })
    } else if (domain.length === 0 && unknown !== '') {
      problems.push({
        rule: 'unknown-domain',
        slot: 'scale.unknown',
        message:
          'unknown paints every value domain leaves out, and with no domain that is every value; list the values that keep their own colors in domain',
      })
    }
  }
  if (invalid !== undefined && kind === 'identity') {
    problems.push({
      rule: 'invalid-scale',
      slot: 'scale.invalid',
      message:
        'invalid paints a record whose field holds no value, and an identity scale paints only the colors its values name, so nothing reads it',
    })
  }
  if (
    invalid &&
    kind !== 'ordinal' &&
    kind !== 'identity' &&
    [...range, missingColor].map(hexOf).includes(hexOf(invalid))
  ) {
    problems.push({
      rule: 'invalid-color',
      slot: 'scale.invalid',
      message: `invalid paints ${invalid}, a color the range or the not-a-number grey already paints, so the figure cannot tell a record with no value from one with a value; pick a color of its own`,
    })
  }
  if (kind !== 'identity') {
    problems.push(...schemeProblems(scale?.scheme, kind === 'ordinal'))
  }
  problems.push(...besideFieldProblems(spec), ...unreadColorMembers(spec))
  return problems
}

/**
 * A constant's `value` or legend `name` written beside a `field`, which
 * paints in their place, as jbrowse-components' `name-beside-field` names
 */
function besideFieldProblems(spec: ColorSpec): ScaleProblem[] {
  const field = fieldChannel(spec)?.field
  return field === undefined
    ? []
    : [
        ...(spec.value === undefined
          ? []
          : [
              {
                rule: 'value-beside-field' as const,
                slot: 'value',
                message: `value is a constant color, and this color maps the field ${field}, which paints in its place; write one of them`,
              },
            ]),
        ...(spec.name === undefined
          ? []
          : [
              {
                rule: 'name-beside-field' as const,
                slot: 'name',
                message:
                  "name is the key entry of a constant value, and this color maps a field, whose scale's key names its values; write scale.names for those",
              },
            ]),
      ]
}

/**
 * What a bar or point panel's or a bar track's value scale says that it
 * cannot draw: a `type` other than `linear` or `log`, and the problems of its
 * ends
 */
export function valueScaleProblems({
  scale,
}: Pick<ValueChannel, 'scale'>): ScaleProblem[] {
  const type: unknown = scale?.type
  return [
    ...(type === undefined || type === 'linear' || type === 'log'
      ? []
      : [
          {
            rule: 'scale-type' as const,
            slot: 'scale.type',
            message: `${JSON.stringify(type)} is no value scale type: linear and log are, and the scale reads as linear`,
          },
        ]),
    ...scaleEndProblems({ scale }, false),
  ]
}
