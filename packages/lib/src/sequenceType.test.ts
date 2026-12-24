import { expect, test } from 'vitest'

import MSAModelF from './model.ts'

function sequenceType(msa: string) {
  return MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa },
  }).sequenceType
}

test('two-base IUPAC codes leave an alignment nucleotide', () => {
  expect(sequenceType('>a\nACGTRY\n>b\nACGTKM\n>c\nACGTSW')).toBe('dna')
  expect(sequenceType('>a\nACGURY\n>b\nACGUNN')).toBe('rna')
})

test('a protein alignment stays amino', () => {
  expect(sequenceType('>a\nMKAANSE\n>b\nMKA-NSE')).toBe('amino')
})

test('missing data written ? leaves a nucleotide alignment nucleotide', () => {
  expect(sequenceType('>a\nACGT\n>b\nTCG?')).toBe('dna')
  expect(sequenceType('>a\nACGU\n>b\n??-?')).toBe('rna')
  expect(sequenceType('>a\nACGTRYACGT\n>b\nACNN??ACGT')).toBe('dna')
  expect(sequenceType('>a\n..--ACGN?')).toBe('dna')
})

test('a short protein with a ? stays amino, and so does one with X or *', () => {
  expect(sequenceType('>a\nMKA?\n>b\nMKAA')).toBe('amino')
  expect(sequenceType('>a\nSKRW?NGS')).toBe('amino')
  expect(sequenceType('>a\n?E\n>b\nA?')).toBe('amino')
  expect(sequenceType('>a\nACG?X')).toBe('amino')
  expect(sequenceType('>a\nACG?*')).toBe('amino')
  expect(sequenceType('>a\n??-\n>b\n?.?')).toBe('amino')
})

test('a ? that leaves a nucleotide alignment as it is leaves its conservation', () => {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    data: { msa: '>a\nACGT\n>b\nTCG?' },
  })
  expect(model.conservation[0]).toBe(0.5)
})
