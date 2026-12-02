/**
 * A field predicate as the JBrowse host reads it (Vega-Lite's, ADR-238 in
 * jbrowse-components): the `field` it reads and the tests its value passes,
 * every one given. `equal` and `oneOf` compare the value as a string, so 2015
 * matches "2015"; the bounds and `range` compare it as a number, either end of
 * `range` `null` for open. A value that is absent or empty is missing:
 * `valid: false` passes exactly those, `valid: true` the rest, and every other
 * test fails one.
 */
export interface FieldPredicate {
  field: string
  equal?: string | number | boolean
  lt?: number
  lte?: number
  gt?: number
  gte?: number
  range?: [number | null, number | null]
  oneOf?: (string | number | boolean)[]
  valid?: boolean
}

const BOUNDS = ['lt', 'lte', 'gt', 'gte'] as const
const TESTS = ['equal', ...BOUNDS, 'range', 'oneOf', 'valid'] as const
const TAKES = `a filter takes field and one of ${TESTS.join(', ')}`

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

function isNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x)
}

function isScalar(x: unknown) {
  return typeof x === 'string' || typeof x === 'boolean' || isNumber(x)
}

function isEnd(x: unknown) {
  return x === null || isNumber(x)
}

function testProblem(key: string, value: unknown) {
  return key === 'oneOf'
    ? Array.isArray(value) && value.length > 0 && value.every(isScalar)
      ? undefined
      : `oneOf is a list of values, and ${JSON.stringify(value)} is not`
    : key === 'range'
      ? Array.isArray(value) && value.length === 2 && value.every(isEnd)
        ? undefined
        : `range is [min, max], each a number or null, and ${JSON.stringify(value)} is not`
      : key === 'valid'
        ? typeof value === 'boolean'
          ? undefined
          : `valid is true or false, and ${JSON.stringify(value)} is neither`
        : key === 'equal'
          ? isScalar(value)
            ? undefined
            : `equal is a string, number or boolean, and ${JSON.stringify(value)} is none`
          : isNumber(value)
            ? undefined
            : `${key} is a number, and ${JSON.stringify(value)} is not`
}

function boundsOf(p: Record<string, unknown>) {
  const at = (key: string) => (isNumber(p[key]) ? p[key] : undefined)
  const range: unknown[] = Array.isArray(p.range) ? p.range : []
  const [min, max] = range
  return {
    low: Math.max(
      at('gt') ?? -Infinity,
      at('gte') ?? -Infinity,
      isNumber(min) ? min : -Infinity,
    ),
    high: Math.min(
      at('lt') ?? Infinity,
      at('lte') ?? Infinity,
      isNumber(max) ? max : Infinity,
    ),
  }
}

function selectsNothing(p: Record<string, unknown>, tests: string[]) {
  const { low, high } = boundsOf(p)
  return low > high
    ? `its bounds run from ${low} to ${high}, which no value lies between`
    : p.valid === false && tests.length > 1
      ? 'valid: false passes only a missing value, which every other test fails'
      : undefined
}

function testsProblem(filter: Record<string, unknown>) {
  const tests = Object.keys(filter).filter(key => key !== 'field')
  const unknown = tests.filter(key => !TESTS.some(t => t === key))
  const typed = tests.flatMap(key => testProblem(key, filter[key]) ?? [])
  return unknown.length > 0
    ? `${unknown.join(', ')} is not a test: ${TAKES}`
    : tests.length === 0
      ? `the filter tests nothing: ${TAKES}`
      : typed.length > 0
        ? typed.join('; ')
        : selectsNothing(filter, tests)
}

/**
 * Why a filter does not read, or undefined when it does: no field, a member
 * that is not a test, no test, a test of the wrong type, or tests no value
 * passes together
 */
export function predicateProblem(filter: unknown) {
  return !isRecord(filter) ||
    typeof filter.field !== 'string' ||
    filter.field === ''
    ? 'a filter names the field it tests, and this one names none'
    : testsProblem(filter)
}

function isMissing(value: string | undefined): value is '' | undefined {
  return value === undefined || value === ''
}

function inBounds(n: number, p: FieldPredicate) {
  const [min, max] = p.range ?? [null, null]
  return (
    Number.isFinite(n) &&
    (p.lt === undefined || n < p.lt) &&
    (p.lte === undefined || n <= p.lte) &&
    (p.gt === undefined || n > p.gt) &&
    (p.gte === undefined || n >= p.gte) &&
    (min === null || n >= min) &&
    (max === null || n <= max)
  )
}

function testsValue(p: FieldPredicate) {
  return (
    p.equal !== undefined ||
    p.oneOf !== undefined ||
    p.range !== undefined ||
    BOUNDS.some(key => p[key] !== undefined)
  )
}

/** whether a value read as text passes one predicate */
export function passesPredicate(value: string | undefined, p: FieldPredicate) {
  return isMissing(value)
    ? p.valid === false && !testsValue(p)
    : p.valid !== false &&
        (p.equal === undefined || String(p.equal) === value) &&
        (p.oneOf === undefined ||
          p.oneOf.some(kept => String(kept) === value)) &&
        (p.range === undefined && BOUNDS.every(key => p[key] === undefined)
          ? true
          : inBounds(Number(value), p))
}
