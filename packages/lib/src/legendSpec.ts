// The legend's shape, copied from jbrowse-components
// packages/core/src/ui/legendSpec.ts, which @jbrowse/core 5.0.0-beta.9 ships
// but the hosts the plugin runs on do not.

/** one stop of a color ramp, `offset` in [0, 1] */
export interface RampStop {
  offset: number
  color: string
}

/** the bar a ramp row draws, with its domain ends printed beneath it */
export interface LegendGradient {
  stops: RampStop[]
  minLabel: string
  maxLabel: string
}

/**
 * One row of a color key: a swatch keying `value` in `color`, a ramp's
 * `gradient`, or with neither a line of text. `hidden` marks a swatch whose
 * value the reader turned off, which the overlay strikes through and the
 * export leaves out.
 */
export interface LegendItem {
  value?: string
  label: string
  color?: string
  gradient?: LegendGradient
  hidden?: boolean
}

/**
 * What a click on a section's swatch hides: its value in each of `fields`,
 * through `hiddenCategories`, or the feature type the accession key lists,
 * through the filter dialog's `turnedOffFeatures`
 */
export type LegendHides =
  | { kind: 'category'; fields: string[] }
  | { kind: 'featureType' }

/**
 * One scale's key. `note` is a line under the title about the scale itself,
 * such as a problem with its declaration. `hides` is absent on a section whose
 * rows are no values, a ramp or a threshold scale's intervals.
 */
export interface LegendSection {
  id: string
  title?: string
  note?: string
  items: LegendItem[]
  hides?: LegendHides
}

/** every key the view draws */
export interface LegendSpec {
  title?: string
  sections: LegendSection[]
}

/**
 * the rows a section of the exported legend lists before a `+N more` line
 * stands for the rest, where the page has no room for more
 */
export const MIN_LEGEND_ITEMS = 20

// the hidden values a `+N more` line names in its hint
const moreHintItems = 40

/**
 * One row as both renderings stack it: a section's `title`, its `note`, a
 * `swatch` or a `gradient` bar. `hint` is the value a swatch keys, which the
 * overlay shows where it differs from the label, and `toggle` what a click on
 * the swatch hides or shows again.
 */
export interface LegendEntry {
  key: string
  kind: 'title' | 'note' | 'swatch' | 'gradient'
  label: string
  color?: string
  gradient?: LegendGradient
  hint?: string
  hidden?: boolean
  toggle?: { hides: LegendHides; value: string }
}

function entryOf(
  item: LegendItem,
  key: string,
  lone?: string,
  hides?: LegendHides,
): LegendEntry {
  return item.gradient
    ? {
        key,
        kind: 'gradient',
        label: item.label || (lone ?? ''),
        gradient: item.gradient,
      }
    : item.color === undefined
      ? { key, kind: 'note', label: item.label }
      : {
          key,
          kind: 'swatch',
          label: item.label,
          color: item.color,
          hint: item.value,
          ...(item.hidden ? { hidden: true } : {}),
          ...(hides && item.value
            ? { toggle: { hides, value: item.value } }
            : {}),
        }
}

/** the sections with every hidden swatch left out, as the export lists them */
export function withoutHidden(sections: LegendSection[]) {
  return sections.map(section => ({
    ...section,
    items: section.items.filter(item => !item.hidden),
  }))
}

/**
 * The sections flattened into the rows both the overlay and the export stack
 * top to bottom. A title row separates one section from the next, and a lone
 * section needs none, so its ramp bar carries its title instead. A section
 * past `limit` rows lists that many and a `+N more` line, whose `hint` names
 * the first of the rest.
 */
export function legendEntries(
  { title, sections }: LegendSpec,
  limit = MIN_LEGEND_ITEMS,
): LegendEntry[] {
  const drawn = sections.filter(s => s.items.length > 0)
  const titled = drawn.length > 1
  return [
    ...(title
      ? [{ key: 'legend-title', kind: 'title' as const, label: title }]
      : []),
    ...drawn.flatMap(section => {
      const { id, items } = section
      const more = items.length - limit
      const lone = titled ? undefined : section.title
      return [
        ...(titled && section.title
          ? [
              {
                key: `${id}:title`,
                kind: 'title' as const,
                label: section.title,
              },
            ]
          : []),
        ...(section.note === undefined
          ? []
          : [
              { key: `${id}:note`, kind: 'note' as const, label: section.note },
            ]),
        ...items
          .slice(0, limit)
          .map((item, i) => entryOf(item, `${id}:${i}`, lone, section.hides)),
        ...(more > 0
          ? [
              {
                key: `${id}:more`,
                kind: 'note' as const,
                label: `+${more} more`,
                hint: [
                  ...items
                    .slice(limit, limit + moreHintItems)
                    .map(item => item.label),
                  ...(more > moreHintItems ? ['…'] : []),
                ].join(', '),
              },
            ]
          : []),
      ]
    }),
  ]
}

/**
 * The entries at the largest per-section `limit` whose rows `fits` accepts,
 * found by doubling the step and then halving it. A section shorter than the
 * limit lists whole, so the longest sections lose rows first. The limit is
 * never below `minimum`, and a legend that outgrows its room there scrolls on
 * screen and lengthens the exported page.
 */
export function fittedLegendEntries(
  spec: LegendSpec,
  fits: (entries: LegendEntry[]) => boolean,
  minimum = MIN_LEGEND_ITEMS,
) {
  const longest = Math.max(0, ...spec.sections.map(s => s.items.length))
  const fitsAt = (limit: number) => fits(legendEntries(spec, limit))
  let good = minimum
  let step = 1
  while (good < longest && fitsAt(Math.min(longest, good + step))) {
    good = Math.min(longest, good + step)
    step *= 2
  }
  let bad = Math.min(longest, good + step)
  while (bad - good > 1) {
    const mid = Math.floor((good + bad) / 2)
    if (fitsAt(mid)) {
      good = mid
    } else {
      bad = mid
    }
  }
  return legendEntries(spec, good)
}
