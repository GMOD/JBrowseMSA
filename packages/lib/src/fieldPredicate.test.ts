import { expect, test } from 'vitest'

import { passesPredicate, predicateProblem } from './fieldPredicate.ts'

test('the bounds compare the value as a number, every one given', () => {
  expect(passesPredicate('2015', { field: 'year', gte: 2010 })).toBe(true)
  expect(passesPredicate('2015', { field: 'year', gt: 2015 })).toBe(false)
  expect(passesPredicate('2015', { field: 'year', lt: 2020, gte: 2015 })).toBe(
    true,
  )
  expect(passesPredicate('2015', { field: 'year', lte: 2014 })).toBe(false)
  expect(passesPredicate('n/a', { field: 'year', gte: 0 })).toBe(false)
  expect(passesPredicate('2015', { field: 'year', range: [null, 2015] })).toBe(
    true,
  )
})

test('equal and oneOf compare the value as a string', () => {
  expect(passesPredicate('2015', { field: 'year', equal: 2015 })).toBe(true)
  expect(passesPredicate('duck', { field: 'host', equal: 'goose' })).toBe(false)
  expect(passesPredicate('true', { field: 'wild', oneOf: [true] })).toBe(true)
})

test('valid: false passes exactly a missing value, valid: true the rest', () => {
  const missing = { field: 'host', valid: false }
  const present = { field: 'host', valid: true }
  expect(passesPredicate(undefined, missing)).toBe(true)
  expect(passesPredicate('', missing)).toBe(true)
  expect(passesPredicate('duck', missing)).toBe(false)
  expect(passesPredicate(undefined, present)).toBe(false)
  expect(passesPredicate('duck', present)).toBe(true)
  expect(passesPredicate(undefined, { field: 'year', lt: 1 })).toBe(false)
})

test('a filter that does not read says why', () => {
  expect(predicateProblem({ field: 'year', gte: 2010 })).toBeUndefined()
  expect(predicateProblem({ oneOf: ['duck'] })).toBe(
    'a filter names the field it tests, and this one names none',
  )
  expect(predicateProblem({ field: 'year', above: 2010 })).toBe(
    'above is not a test: a filter takes field and one of equal, lt, lte, gt, gte, range, oneOf, valid',
  )
  expect(predicateProblem({ field: 'year' })).toBe(
    'the filter tests nothing: a filter takes field and one of equal, lt, lte, gt, gte, range, oneOf, valid',
  )
  expect(predicateProblem({ field: 'year', gte: '2010' })).toBe(
    'gte is a number, and "2010" is not',
  )
  expect(predicateProblem({ field: 'year', range: [2010] })).toBe(
    'range is [min, max], each a number or null, and [2010] is not',
  )
  expect(predicateProblem({ field: 'year', gt: 2020, lt: 2010 })).toBe(
    'its bounds run from 2020 to 2010, which no value lies between',
  )
  expect(predicateProblem({ field: 'year', valid: false, gte: 1 })).toBe(
    'valid: false passes only a missing value, which every other test fails',
  )
})
