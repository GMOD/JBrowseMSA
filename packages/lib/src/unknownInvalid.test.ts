// scale.unknown and scale.invalid, read as jbrowse-components'
// packages/core/src/util/colorScale.ts reads them
import { expect, test } from 'vitest'

import { colorProblems } from './scaleProblems.ts'
import {
  missingColor,
  noValueLabel,
  notANumberLabel,
  otherValuesLabel,
  resolveScale,
} from './scales.ts'

test('unknown paints every value the domain leaves out, keyed as one Other row', () => {
  const { colorOf, items } = resolveScale(
    { domain: ['a', 'b'], range: ['#e41a1c', '#377eb8'], unknown: '#999999' },
    ['a', 'b', 'c', 'd'],
  )
  expect(['a', 'b', 'c', 'd'].map(colorOf)).toEqual([
    '#e41a1c',
    '#377eb8',
    '#999999',
    '#999999',
  ])
  expect(items).toEqual([
    { value: 'a', label: 'a', color: '#e41a1c' },
    { value: 'b', label: 'b', color: '#377eb8' },
    { label: otherValuesLabel, color: '#999999' },
  ])
})

test('a scheme colors the domain values in order, and unknown: "" leaves the rest the plain mark', () => {
  const { colorOf, items } = resolveScale(
    { domain: ['b'], scheme: 'set1', unknown: '' },
    ['a', 'b'],
  )
  expect(colorOf('b')).toBe('#e41a1c')
  expect(colorOf('a')).toBeUndefined()
  expect(items.map(i => i.label)).toEqual(['b'])
})

test('no Other row while every value is listed, and without unknown a value past the range takes the next palette color', () => {
  const scale = { domain: ['a'], range: ['#e41a1c'] }
  expect(
    resolveScale({ ...scale, unknown: '#999999' }, ['a']).items,
  ).toHaveLength(1)
  expect(resolveScale(scale, ['a', 'b']).colorOf('b')).toBeDefined()
  expect(resolveScale(scale, ['a', 'b']).colorOf('b')).not.toBe('#e41a1c')
})

test('invalid paints a record with no value on an ordinal scale', () => {
  const { colorOf, items } = resolveScale({ invalid: '#000000' }, [
    'a',
    undefined,
  ])
  expect(colorOf(undefined)).toBe('#000000')
  expect(items.at(-1)).toEqual({
    value: '',
    label: noValueLabel,
    color: '#000000',
  })
  expect(resolveScale(undefined, ['a', undefined]).colorOf(undefined)).toBe(
    undefined,
  )
})

test('invalid paints a missing number apart from one that is no number', () => {
  const { colorOf, items } = resolveScale(
    { type: 'threshold', domain: [1], invalid: '#000000' },
    ['0', 'NA', undefined],
    { missingLabel: 'not sampled' },
  )
  expect(colorOf(undefined)).toBe('#000000')
  expect(colorOf('NA')).toBe(missingColor)
  expect(items.slice(-2)).toEqual([
    { value: '', label: notANumberLabel, color: missingColor },
    { value: '', label: 'not sampled', color: '#000000' },
  ])
})

test('unknown and invalid where nothing reads them, and an unread member, are problems', () => {
  const rules = (spec: Parameters<typeof colorProblems>[0]) =>
    colorProblems(spec).map(p => p.rule)
  expect(rules({ scale: { type: 'linear', unknown: '#999' } })).toEqual([
    'unknown-scale',
  ])
  expect(rules({ scale: { unknown: '#999' } })).toEqual(['unknown-domain'])
  expect(rules({ scale: { unknown: '' } })).toEqual([])
  expect(rules({ scale: { type: 'identity', invalid: '#000' } })).toEqual([
    'invalid-scale',
  ])
  expect(
    rules({
      scale: {
        type: 'threshold',
        domain: [1],
        range: ['#000000', '#ffffff'],
        invalid: '#000000',
      },
    }),
  ).toEqual(['invalid-color'])
  expect(
    colorProblems({ scale: { domain: ['a'], range: ['red'] }, legend: {} }),
  ).toEqual([])
})

test('unknown with no domain paints every value, keyed as one Other row', () => {
  const { colorOf, items } = resolveScale({ unknown: '#999999' }, ['a', 'b'])
  expect(['a', 'b'].map(colorOf)).toEqual(['#999999', '#999999'])
  expect(items).toEqual([{ label: otherValuesLabel, color: '#999999' }])
})

test('an empty value is no value, with or without unknown and invalid', () => {
  const withUnknown = resolveScale(
    { domain: ['a'], range: ['#e41a1c'], unknown: '#999999' },
    ['a', ''],
  )
  expect(withUnknown.colorOf('')).toBeUndefined()
  expect(withUnknown.items.map(i => i.label)).toEqual(['a'])
  const withInvalid = resolveScale({ invalid: '#000000' }, ['a', ''])
  expect(withInvalid.colorOf('')).toBe('#000000')
  expect(withInvalid.items.at(-1)).toEqual({
    value: '',
    label: noValueLabel,
    color: '#000000',
  })
  const neither = resolveScale(undefined, ['a', ''])
  expect(neither.colorOf('')).toBeUndefined()
  expect(neither.items.map(i => i.value)).toEqual(['a'])
})

test('invalid-color compares colors, not their spellings', () => {
  const rules = (spec: Parameters<typeof colorProblems>[0]) =>
    colorProblems(spec).map(p => p.rule)
  expect(
    rules({
      scale: {
        type: 'threshold',
        domain: [1],
        range: ['red', 'blue'],
        invalid: '#ff0000',
      },
    }),
  ).toEqual(['invalid-color'])
  expect(
    rules({ scale: { type: 'linear', invalid: 'rgb(217, 217, 217)' } }),
  ).toEqual(['invalid-color'])
})
