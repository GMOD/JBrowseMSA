// @vitest-environment jsdom
//
// What the overlay remembers between one opening of a view and the next: the
// reader's choice to hide it, the annotations belonging to the file currently
// loaded, and which types they filtered out.
import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import MSAModelF from './model.ts'

const msa = '>a\nMKAANSE\n>b\nMKA-NSE'
const gff = `##gff-version 3
a\tPfam\tprotein_match\t1\t3\t.\t+\t.\tName=PF00001;signature_desc=one
b\tPfam\tprotein_match\t2\t5\t.\t+\t.\tName=PF00002;signature_desc=two
`

function makeModel(data: Record<string, string> = { msa, gff }) {
  const model = MSAModelF().create({
    id: 'annotations-state-test',
    type: 'MsaView',
    msaFormat: 'fasta',
    data,
  })
  model.setWidth(800)
  return model
}

test('annotations load drawn, and stay hidden once hidden', () => {
  const model = makeModel()
  expect(model.annotations.length).toBe(2)
  expect(model.actuallyShowDomains).toBe(true)

  model.setShowDomains(false)
  const restored = MSAModelF().create(getSnapshot(model))
  restored.setWidth(800)

  // the gff is parsed again on the way in, and used to turn the overlay back
  // on as it went: a link shared with it hidden opened with it drawn
  expect(restored.annotations.length).toBe(2)
  expect(restored.actuallyShowDomains).toBe(false)
})

test('a new alignment does not keep the old annotations', () => {
  const model = makeModel()
  model.setData({ msa: '>x\nAAAA\n>y\nAAAA' })
  expect(model.annotations).toEqual([])
  expect(model.actuallyShowDomains).toBe(false)
})

test('only the filtered-out types reach the snapshot', () => {
  const model = makeModel()
  expect(getSnapshot(model).turnedOffFeatures).toBeUndefined()
  expect(model.visibleDomainTypes.map(d => d.accession)).toEqual([
    'PF00001',
    'PF00002',
  ])

  model.setFilter('PF00001', false)
  expect(getSnapshot(model).turnedOffFeatures).toEqual({
    PF00001: true,
  })
  expect(model.visibleDomainTypes.map(d => d.accession)).toEqual(['PF00002'])

  model.setFilter('PF00001', true)
  expect(getSnapshot(model).turnedOffFeatures).toBeUndefined()
})

test('a type the next file does not have leaves nothing behind', () => {
  const model = makeModel()
  model.setFilter('PF00001', false)
  model.setData({
    msa,
    gff: `##gff-version 3
a\tPfam\tprotein_match\t1\t3\t.\t+\t.\tName=PF00009;signature_desc=nine
`,
  })
  // the second file's type is drawn without anyone having to enumerate it, and
  // the first file's accessions are not in the annotation list any more
  expect(model.visibleDomainTypes.map(d => d.accession)).toEqual(['PF00009'])
  expect([...model.annotationTypes.keys()]).toEqual(['PF00009'])
})

test('a GFF naming no row of the alignment warns', () => {
  const stray = gff.replace('\na\t', '\nx\t').replace('\nb\t', '\ny\t')
  const model = makeModel({ msa, gff: stray })
  expect(model.annotations.length).toBe(2)
  expect(model.warnings).toEqual([
    '0 of 2 annotations name a row in this alignment',
  ])
  expect(makeModel().warnings).toEqual([])
})

test('an InterProScan JSON response in place of the GFF draws its domains', () => {
  const scan = {
    results: [
      {
        xref: [{ id: 'a' }],
        matches: [
          {
            signature: {
              entry: { accession: 'IPR999999', name: 'Testdomain' },
            },
            locations: [{ start: 2, end: 5 }],
          },
        ],
      },
    ],
  }
  const model = makeModel({ msa, gff: JSON.stringify(scan) })
  expect(model.annotations.map(a => [a.id, a.start, a.end])).toEqual([
    ['a', 2, 5],
  ])
})

test('a GFF on a row outside the focused clade does not warn', () => {
  const model = makeModel({
    msa: '>a\nACGT\n>b\nACGT\n>c\nACGT\n>d\nACGT\n',
    tree: '((a:1,b:1):1,(c:1,d:1):1);',
    gff: 'a\t.\tdomain\t1\t3\t.\t.\t.\tName=x\n',
  })
  const cd = model.leaves.find(l => l.data.name === 'c')!.parent!.data.id
  model.setShowOnly(cd)
  expect(model.warnings).toEqual([])
})

test('Stockholm #=GR spans keep one identity between reads', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    data: {
      msa: `# STOCKHOLM 1.0
#=GR a pAS   ..*...
a  ACGTAC
b  ACGTAC
//
`,
    },
  })
  model.setFilter('pAS', true)
  const [band] = model.domainBands.get('a')!
  expect(model.allAnnotations[0]).toBe(model.allAnnotations[0])
  expect(model.featureColors.get(band!.annotation)).toBeDefined()
})

test('a GFF that lands before the alignment does not warn', () => {
  const model = makeModel({ gff })
  expect(model.warnings).toEqual([])
  model.setData({ msa, gff })
  expect(model.warnings).toEqual([])
})

test('the row-mismatch warning clears once the rows match', () => {
  const stray = gff.replace('\na\t', '\nx\t').replace('\nb\t', '\ny\t')
  const model = makeModel({ msa, gff: stray })
  expect(model.warnings).toHaveLength(1)
  model.setData({ msa, gff })
  expect(model.warnings).toEqual([])
})

test('a dismissed row-mismatch warning stays dismissed until it changes', () => {
  const stray = gff.replace('\na\t', '\nx\t').replace('\nb\t', '\ny\t')
  const model = makeModel({ msa, gff: stray })
  model.clearWarnings()
  expect(model.warnings).toEqual([])
  model.setData({ msa, gff: stray.replace(/\ny\t.*\n/, '\n') })
  expect(model.warnings).toEqual([
    '0 of 1 annotations name a row in this alignment',
  ])
})

test('annotations that do not parse leave none of the last file drawn', () => {
  const model = makeModel()
  model.setGFF('{"results": 3}')
  expect(model.warnings.join()).toMatch(/did not parse/)
  expect(model.annotations).toEqual([])
})
