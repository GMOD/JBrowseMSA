import { useMemo, useState } from 'react'

import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { MSAViewer } from 'react-msaview'

import { f12CdsMSA } from './data'
import { compareCodons, translate } from './geneticCode'

import type { Change, CodonComparison, Row } from './geneticCode'
import type { ColumnTrackSpec, Feature } from 'react-msaview'

// The example reads the F12 coding alignment as codons of the row the reader
// picks. It translates that row with the standard genetic code and compares
// the bases every other row has at the same three columns (geneticCode.ts).
// The viewer draws the result as four column tracks and one row feature per
// changed codon, which the top-level `encoding.color` colors by its `change`
// field.
// A bar row panel beside the tree counts each row's non-synonymous codons.
//
// Every track names the reference in `row`, so its values hold one character
// or number per base of the reference and the viewer places them through the
// gaps.
// The translation puts each amino acid over the middle base of its codon, and
// the codon track writes every tenth codon's number from its first base.
// `region` opens the view on codons 61 to 80, around the cetaceans' shared
// 1-bp deletion. Switching the reference swaps the features and the tracks
// on the same model, so the view keeps the reader's place.
const rows: Row[] = f12CdsMSA
  .split('\n')
  .filter(line => line && !line.startsWith('#') && !line.startsWith('//'))
  .map(line => {
    const [name = '', sequence = ''] = line.split(/\s+/)
    return { name, sequence }
  })

const changeColors: Record<Change, string> = {
  synonymous: '#56b4e9',
  'non-synonymous': '#e69f00',
  stop: '#000000',
  gapped: '#999999',
}

const codonStep = 10

const layers = {
  numbers: 'Codon numbers',
  translation: 'Translation',
  counts: 'Changes per codon',
  features: 'Changed codons in each row',
  rowCounts: 'Non-synonymous codons per row',
}
type Layer = keyof typeof layers

function isLayer(name: string): name is Layer {
  return name in layers
}
type TrackLayer = Exclude<Layer, 'features' | 'rowCounts'>
const trackLayers: TrackLayer[] = ['numbers', 'translation', 'counts']

function codonTracks(
  codons: CodonComparison[],
  reference: string,
): Record<TrackLayer, ColumnTrackSpec[]> {
  const bases = 3 * codons.length
  const numbers = Array<string>(bases).fill(' ')
  const translation = Array<string>(bases).fill(' ')
  const synonymous = Array<number>(bases).fill(0)
  const nonSynonymous = Array<number>(bases).fill(0)
  for (const { number, aminoAcid, changes } of codons) {
    const first = 3 * (number - 1)
    translation[first + 1] = aminoAcid
    if (number % codonStep === 0) {
      const label = String(number).split('')
      numbers.splice(first, label.length, ...label)
    }
    const count = (change: Change) =>
      changes.filter(c => c.change === change).length
    synonymous.fill(count('synonymous'), first, first + 3)
    nonSynonymous.fill(count('non-synonymous'), first, first + 3)
  }
  const bar = {
    mark: 'bar' as const,
    encoding: { y: { scale: { domainMax: rows.length - 1 } } },
    height: 30,
    row: reference,
  }
  return {
    numbers: [
      {
        id: 'codon-number',
        name: 'Codon',
        mark: 'text',
        values: numbers.join(''),
        encoding: { color: { scale: { unknown: '' } } },
        row: reference,
      },
    ],
    translation: [
      {
        id: 'translation',
        name: `${reference} protein`,
        mark: 'text',
        values: translation.join(''),
        encoding: {
          color: {
            scale: { domain: ['*'], range: [changeColors.stop], unknown: '' },
          },
        },
        row: reference,
      },
    ],
    counts: [
      {
        ...bar,
        id: 'synonymous',
        name: 'Synonymous',
        values: synonymous,
        encoding: {
          ...bar.encoding,
          color: { value: changeColors.synonymous },
        },
      },
      {
        ...bar,
        id: 'non-synonymous',
        name: 'Non-synonymous',
        values: nonSynonymous,
        encoding: {
          ...bar.encoding,
          color: { value: changeColors['non-synonymous'] },
        },
      },
    ],
  }
}

// each row's count of non-synonymous codons against the reference, the field
// the bar row panel reads. The reference itself has no count and no bar.
function nonSynonymousByRow(codons: CodonComparison[], reference: string) {
  const counts = new Map(
    rows.filter(({ name }) => name !== reference).map(({ name }) => [name, 0]),
  )
  for (const { changes } of codons) {
    for (const { row, change } of changes) {
      if (change === 'non-synonymous') {
        counts.set(row, (counts.get(row) ?? 0) + 1)
      }
    }
  }
  return Object.fromEntries(
    [...counts].map(([name, nonSynonymous]) => [name, { nonSynonymous }]),
  )
}

// one feature per changed codon, in the row's own residue numbers
function changedCodons(codons: CodonComparison[]): Feature[] {
  return codons.flatMap(({ number, codon, aminoAcid, changes }) =>
    changes.map(({ row, change, codon: theirs, start, end }) => {
      const theirAminoAcid = translate(theirs)
      return {
        row,
        start,
        end,
        name: change,
        description: `codon ${number}: ${codon}>${theirs}${theirAminoAcid ? ` (${aminoAcid}>${theirAminoAcid})` : ''}`,
        change,
      }
    }),
  )
}

export default function CodonView() {
  const [reference, setReference] = useState('human')
  const [shown, setShown] = useState<Record<Layer, boolean>>({
    numbers: true,
    translation: true,
    counts: true,
    features: true,
    rowCounts: true,
  })
  const { tracks, features, rowData } = useMemo(() => {
    const codons = compareCodons(rows, reference)
    return {
      tracks: codonTracks(codons, reference),
      features: changedCodons(codons),
      rowData: nonSynonymousByRow(codons, reference),
    }
  }, [reference])

  return (
    <div>
      <Stack
        direction="row"
        spacing={2}
        sx={{ mb: 1, flexWrap: 'wrap', alignItems: 'center' }}
      >
        <TextField
          select
          size="small"
          label="Reference"
          value={reference}
          onChange={event => {
            setReference(event.target.value)
          }}
          sx={{ minWidth: 160 }}
        >
          {rows.map(({ name }) => (
            <MenuItem key={name} value={name}>
              {name}
            </MenuItem>
          ))}
        </TextField>
        {Object.keys(layers)
          .filter(isLayer)
          .map(layer => (
            <FormControlLabel
              key={layer}
              label={layers[layer]}
              control={
                <Checkbox
                  size="small"
                  checked={shown[layer]}
                  onChange={event => {
                    setShown({ ...shown, [layer]: event.target.checked })
                  }}
                />
              }
            />
          ))}
      </Stack>
      <MSAViewer
        msa={f12CdsMSA}
        features={shown.features ? features : undefined}
        residues={{
          encoding: {
            fill: { field: 'letter', scale: { scheme: 'nucleotide' } },
          },
        }}
        relativeTo={reference}
        region={{ row: 'human', start: 181, end: 240 }}
        height={510}
        columnTracks={trackLayers.flatMap(layer =>
          shown[layer] ? tracks[layer] : [],
        )}
        rowData={rowData}
        rowPanels={
          shown.rowCounts
            ? [
                {
                  mark: 'bar',
                  encoding: { x: { field: 'nonSynonymous' } },
                  name: 'non-synonymous',
                  width: 110,
                },
              ]
            : []
        }
        encoding={{
          color: {
            field: 'change',
            scale: {
              domain: Object.keys(changeColors),
              range: Object.values(changeColors),
            },
          },
        }}
      />
    </div>
  )
}
