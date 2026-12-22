import { isSiteType } from './constants.ts'

import type { Annotation } from './types.ts'

/** the text of a feature's own property, a strand as GFF writes it */
function ownField(annotation: Annotation, field: string) {
  const own: unknown = Reflect.get(annotation, field)
  return typeof own === 'string'
    ? own
    : typeof own !== 'number'
      ? undefined
      : field === 'strand'
        ? own < 0
          ? '-'
          : '+'
        : String(own)
}

/** the value of a field a feature writes no text for */
function derivedField(annotation: Annotation, field: string) {
  return field === 'type'
    ? annotation.featureType
    : field === 'kind'
      ? isSiteType(annotation.featureType)
        ? 'site'
        : 'domain'
      : undefined
}

/**
 * The value a feature gives an encoded field, as text: an Annotation property,
 * with `strand` as `+` or `-`, else one of the GFF attributes the parser kept,
 * else for `type` the feature type, and for `kind` the derived `site` for a
 * feature type `isSiteType` reads as a site and `domain` for any other
 */
export function featureField(annotation: Annotation, field: string) {
  return (
    ownField(annotation, field) ??
    annotation.attributes?.[field] ??
    derivedField(annotation, field)
  )
}

/** the value each feature gives a field, undefined where one has none */
export function featureValues(list: Annotation[], field: string) {
  return list.map(a => featureField(a, field))
}

/**
 * The name a feature answers to in a transform: its GFF `Name` attribute, else
 * the name the parser gave it.
 */
export function featureName(annotation: Annotation) {
  return featureField(annotation, 'Name') ?? featureField(annotation, 'name')
}
