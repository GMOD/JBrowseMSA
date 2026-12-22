/** the ids of the tracks the viewer makes from the data it is given */
export const builtInTrackIds = new Set([
  'base-pairs',
  'conservation',
  'property-conservation',
  'sequence-logo',
  'position-ruler',
  'reference-row',
  'highlight-brackets',
])

/** the tracks computed from an alignment's columns, top to bottom */
export function computedTracks(sequenceType: 'dna' | 'rna' | 'amino') {
  return [
    {
      id: 'conservation',
      name: 'Conservation',
      kind: 'bar' as const,
      barColor: 'gray',
    },
    ...(sequenceType === 'amino'
      ? [
          {
            id: 'property-conservation',
            name: 'Property conservation',
            kind: 'bar' as const,
            barColor: '#6a51a3',
          },
        ]
      : []),
    {
      id: 'sequence-logo',
      name: 'Sequence logo',
      kind: 'logo' as const,
    },
    // last, so it sits against the alignment it numbers
    {
      id: 'position-ruler',
      name: 'Position',
      kind: 'ruler' as const,
    },
  ]
}
