import { isSiteType } from './constants.ts'

import type { Annotation } from './types.ts'

/**
 * The value a feature gives an encoded field: `kind`, derived as `site` for a
 * feature type `isSiteType` reads as a site and `domain` for any other, else
 * an Annotation property, else one of the GFF attributes the parser kept.
 */
export function featureField(annotation: Annotation, field: string) {
  const own: unknown =
    field === 'kind'
      ? isSiteType(annotation.featureType)
        ? 'site'
        : 'domain'
      : (Reflect.get(annotation, field) ?? annotation.attributes?.[field])
  return typeof own === 'string' ? own : undefined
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
