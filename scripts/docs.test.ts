import { readFileSync, readdirSync } from 'node:fs'

import { expect, test } from 'vitest'

const read = (file: string) => readFileSync(file, 'utf8')
const sorted = (names: Iterable<string>) => [...new Set(names)].toSorted()

const section = (page: string, heading: string) =>
  page.split(`\n${heading}\n`)[1]?.split(/\n#{2,3} /)[0] ?? ''

test("docs/urlparams.md's shorthand table has a row for every short form the generated MsaSpec reference lists, and for no other", () => {
  expect(
    sorted(
      [
        ...section(
          read('docs/urlparams.md'),
          '## What the value holds',
        ).matchAll(/^\| `(\w+)`/gm),
      ].map(([, key = '']) => key),
    ),
  ).toEqual(
    sorted(
      [
        ...section(
          read('packages/lib/schema/MsaSpec.md'),
          '## Members',
        ).matchAll(/^- `(\w+)`/gm),
      ].map(([, key = '']) => key),
    ),
  )
})

test('docs/ holds five pages or fewer beside the tutorials', () => {
  expect(
    readdirSync('docs').filter(file => file.endsWith('.md')).length,
  ).toBeLessThanOrEqual(5)
})
