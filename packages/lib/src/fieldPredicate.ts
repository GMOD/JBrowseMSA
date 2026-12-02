/**
 * A field predicate as jbrowse-components reads it (Vega-Lite's, ADR-238
 * there, `packages/core/src/util/fieldPredicate.ts`): the `field` it reads and
 * the tests its value passes, every one given. `equal` names the one value
 * kept and `oneOf` a list, and beside each other a value passes both; each
 * member compares in its own type: a number against the value read as a
 * number, so 1 matches "1.0", and text or a boolean against the value's text.
 * A `null` member, which R writes for an NA, matches nothing. The bounds
 * compare the value as a number, and `range` holds inclusive bounds with
 * either end `null` for open. A value that is
 * absent or empty is missing: `valid: false` passes exactly those,
 * `valid: true` the rest, and every other test fails one.
 */
export interface FieldPredicate {
  field: string
  equal?: string | number | boolean
  lt?: number
  lte?: number
  gt?: number
  gte?: number
  range?: [number | null, number | null]
  oneOf?: (string | number | boolean | null)[]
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

function numberOf(value: unknown) {
  return isNumber(value)
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN
}

function isEnd(x: unknown) {
  return x === null || Number.isFinite(numberOf(x))
}

function isTest(key: string) {
  return TESTS.some(test => test === key)
}

function testProblem(key: string, value: unknown) {
  return key === 'oneOf'
    ? Array.isArray(value) && value.every(v => v === null || isScalar(v))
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

function endOf(p: Record<string, unknown>, index: number) {
  const range: unknown[] = Array.isArray(p.range) ? p.range : []
  const end = numberOf(range[index])
  return Number.isFinite(end) ? end : undefined
}

/** the narrowest of the bounds, and whether a value at it passes */
function boundsOf(p: Record<string, unknown>) {
  const at = (key: string) => (isNumber(p[key]) ? p[key] : undefined)
  const lows = [
    { at: at('gt'), open: true },
    { at: at('gte'), open: false },
    { at: endOf(p, 0), open: false },
  ].filter(b => b.at !== undefined)
  const highs = [
    { at: at('lt'), open: true },
    { at: at('lte'), open: false },
    { at: endOf(p, 1), open: false },
  ].filter(b => b.at !== undefined)
  const low = Math.max(-Infinity, ...lows.map(b => b.at ?? -Infinity))
  const high = Math.min(Infinity, ...highs.map(b => b.at ?? Infinity))
  const open = [...lows, ...highs].some(
    b => b.open && (b.at === low || b.at === high),
  )
  return { low, high, empty: low > high || (low === high && open) }
}

function selectsNothing(p: Record<string, unknown>, tests: string[]) {
  const { low, high, empty } = boundsOf(p)
  return empty
    ? `its bounds run from ${low} to ${high}, which no value lies between`
    : p.valid === false && tests.length > 1
      ? 'valid: false passes only a missing value, which every other test fails'
      : undefined
}

function writtenMembers(filter: Record<string, unknown>) {
  return Object.keys(filter).filter(
    key => key !== 'field' && filter[key] !== undefined,
  )
}

function testsProblem(filter: Record<string, unknown>) {
  const tests = writtenMembers(filter).filter(isTest)
  const unknown = writtenMembers(filter).filter(key => !isTest(key))
  const typed = tests.flatMap(key => testProblem(key, filter[key]) ?? [])
  return tests.length === 0
    ? unknown.length > 0
      ? `${unknown.join(', ')} is not a test: ${TAKES}`
      : `the filter tests nothing: ${TAKES}`
    : typed.length > 0
      ? typed.join('; ')
      : selectsNothing(filter, tests)
}

/**
 * Why a filter does not read, or undefined when it does: no field, no test, a
 * test of the wrong type, or tests no value passes together
 */
export function predicateProblem(filter: unknown) {
  return !isRecord(filter) ||
    typeof filter.field !== 'string' ||
    filter.field === ''
    ? 'a filter names the field it tests, and this one names none'
    : testsProblem(filter)
}

/**
 * The members of a filter that reads which are not tests, named, or undefined
 * when it has none: the filter applies its tests and leaves them out
 */
export function ignoredMembers(filter: unknown) {
  const unknown = isRecord(filter)
    ? writtenMembers(filter).filter(key => !isTest(key))
    : []
  return predicateProblem(filter) === undefined && unknown.length > 0
    ? `${unknown.join(', ')} is not a test, so the filter leaves it out: ${TAKES}`
    : undefined
}

/** whether some value passes both `equal` and the `oneOf` entry `listed` */
function meets(equal: string | number | boolean, listed: unknown) {
  return typeof equal === 'number'
    ? numberOf(listed) === equal
    : isScalar(listed) && isListed(String(equal), [listed])
}

/**
 * Why `equal` beside `oneOf` in a filter that reads says more than it needs
 * to, or undefined where the filter writes one of them or neither. The
 * filter applies both either way: with `equal` among the values `oneOf`
 * lists the pair keeps what `equal` keeps, and with `equal` outside them it
 * keeps nothing.
 */
export function equalBesideOneOf(filter: unknown) {
  const equal = isRecord(filter) ? filter.equal : undefined
  const oneOf = isRecord(filter) ? filter.oneOf : undefined
  return predicateProblem(filter) !== undefined ||
    !isScalar(equal) ||
    !Array.isArray(oneOf)
    ? undefined
    : oneOf.some(listed => meets(equal, listed))
      ? `equal ${JSON.stringify(equal)} is among the values oneOf lists, and a value must pass both, so oneOf adds nothing: write equal alone`
      : `equal ${JSON.stringify(equal)} is none of the values oneOf lists, and a value must pass both, so nothing passes: write equal or oneOf alone`
}

/**
 * What a filter that reads says beside its tests: each member that is not a
 * test, and `equal` beside `oneOf`. The filter applies its tests either way.
 */
export function predicateNotices(filter: unknown) {
  return [ignoredMembers(filter), equalBesideOneOf(filter)].filter(
    (notice): notice is string => notice !== undefined,
  )
}

function isMissing(value: string | undefined): value is '' | undefined {
  return value === undefined || value === ''
}

function inBounds(n: number, p: FieldPredicate) {
  const min = p.range?.[0]
  const max = p.range?.[1]
  return (
    Number.isFinite(n) &&
    (p.lt === undefined || n < p.lt) &&
    (p.lte === undefined || n <= p.lte) &&
    (p.gt === undefined || n > p.gt) &&
    (p.gte === undefined || n >= p.gte) &&
    (min === null || min === undefined || n >= numberOf(min)) &&
    (max === null || max === undefined || n <= numberOf(max))
  )
}

function bounded(p: FieldPredicate) {
  return p.range !== undefined || BOUNDS.some(key => p[key] !== undefined)
}

function listsValues(p: FieldPredicate) {
  return p.equal !== undefined || p.oneOf !== undefined
}

function passesLists(value: string, p: FieldPredicate) {
  return (
    (p.equal === undefined || isListed(value, [p.equal])) &&
    (p.oneOf === undefined || isListed(value, p.oneOf))
  )
}

function isListed(value: string, listed: (string | number | boolean | null)[]) {
  return listed.some(kept =>
    kept === null
      ? false
      : typeof kept === 'number'
        ? numberOf(value) === kept
        : String(kept) === value,
  )
}

/** whether a value read as text passes one predicate */
export function passesPredicate(value: string | undefined, p: FieldPredicate) {
  return isMissing(value)
    ? p.valid === false && !listsValues(p) && !bounded(p)
    : p.valid !== false &&
        passesLists(value, p) &&
        (!bounded(p) || inBounds(numberOf(value), p))
}
