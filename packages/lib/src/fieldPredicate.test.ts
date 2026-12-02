import { expect, test } from 'vitest'

import {
  equalBesideOneOf,
  ignoredMembers,
  passesPredicate,
  predicateNotices,
  predicateProblem,
} from './fieldPredicate.ts'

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

test('equal beside oneOf keeps a value passing both, a number member read as a number', () => {
  expect(passesPredicate('1.0', { field: 'n', oneOf: [1] })).toBe(true)
  expect(passesPredicate('1.0', { field: 'n', oneOf: ['1'] })).toBe(false)
  expect(passesPredicate('a', { field: 'x', equal: 'a', oneOf: ['b'] })).toBe(
    false,
  )
  expect(
    passesPredicate('a', { field: 'x', equal: 'a', oneOf: ['a', 'b'] }),
  ).toBe(true)
  expect(
    passesPredicate('b', { field: 'x', equal: 'a', oneOf: ['a', 'b'] }),
  ).toBe(false)
  expect(
    passesPredicate('duck', { field: 'host', oneOf: ['duck', null] }),
  ).toBe(true)
  expect(passesPredicate('null', { field: 'host', oneOf: [null] })).toBe(false)
  expect(passesPredicate('duck', { field: 'host', oneOf: [] })).toBe(false)
  expect(predicateProblem({ field: 'host', oneOf: [] })).toBeUndefined()
  expect(
    predicateProblem({ field: 'host', oneOf: ['duck', null] }),
  ).toBeUndefined()
})

test('a blank value is no number, and a range end may be written as text', () => {
  expect(passesPredicate('  ', { field: 'n', lte: 5 })).toBe(false)
  expect(
    // @ts-expect-error a text end, which hand-written links carry
    passesPredicate('2015', { field: 'year', range: ['2010', null] }),
  ).toBe(true)
  expect(
    predicateProblem({ field: 'year', range: ['2010', null] }),
  ).toBeUndefined()
})

test('bounds meeting at an excluded end select nothing', () => {
  expect(predicateProblem({ field: 'n', gt: 5, lt: 5 })).toBe(
    'its bounds run from 5 to 5, which no value lies between',
  )
  expect(predicateProblem({ field: 'n', gte: 5, lte: 5 })).toBeUndefined()
})

test('a member that is not a test beside one that is is left out and named', () => {
  const filter = { field: 'host', oneOf: ['duck'], label: 'ducks' }
  expect(predicateProblem(filter)).toBeUndefined()
  expect(ignoredMembers(filter)).toBe(
    'label is not a test, so the filter leaves it out: a filter takes field and one of equal, lt, lte, gt, gte, range, oneOf, valid',
  )
  expect(passesPredicate('duck', filter)).toBe(true)
})

test('a member set to undefined is not written', () => {
  expect(
    predicateProblem({ field: 'year', gte: 2010, lte: undefined }),
  ).toBeUndefined()
  expect(
    passesPredicate('2015', { field: 'year', gte: 2010, lte: undefined }),
  ).toBe(true)
})

test('equal beside oneOf is noted as redundant where oneOf lists it, and as passing nothing where it does not', () => {
  const redundant = { field: 'x', equal: 'a', oneOf: ['a', 'b'] }
  expect(predicateProblem(redundant)).toBeUndefined()
  expect(equalBesideOneOf(redundant)).toBe(
    'equal "a" is among the values oneOf lists, and a value must pass both, so oneOf adds nothing: write equal alone',
  )
  const empty = { field: 'x', equal: 'a', oneOf: ['b'] }
  expect(equalBesideOneOf(empty)).toBe(
    'equal "a" is none of the values oneOf lists, and a value must pass both, so nothing passes: write equal or oneOf alone',
  )
  expect(passesPredicate('a', redundant)).toBe(true)
  expect(passesPredicate('b', redundant)).toBe(false)
  expect(passesPredicate('a', empty)).toBe(false)
})

test('equal and oneOf meet as the predicate compares them, a number by its value', () => {
  expect(equalBesideOneOf({ field: 'x', equal: 1, oneOf: ['1.0'] })).toContain(
    'oneOf adds nothing',
  )
  expect(equalBesideOneOf({ field: 'x', equal: '1', oneOf: [1] })).toContain(
    'oneOf adds nothing',
  )
  expect(equalBesideOneOf({ field: 'x', equal: 'a', oneOf: [null] })).toContain(
    'nothing passes',
  )
  expect(equalBesideOneOf({ field: 'x', equal: 'a' })).toBeUndefined()
  expect(equalBesideOneOf({ field: 'x', oneOf: ['a'] })).toBeUndefined()
  expect(equalBesideOneOf({ equal: 'a', oneOf: ['a'] })).toBeUndefined()
})

test("a filter's notices list each member that is not a test and equal beside oneOf", () => {
  expect(
    predicateNotices({ field: 'x', equal: 'a', oneOf: ['a'], label: 'A' }),
  ).toHaveLength(2)
  expect(predicateNotices({ field: 'x', equal: 'a' })).toEqual([])
})
