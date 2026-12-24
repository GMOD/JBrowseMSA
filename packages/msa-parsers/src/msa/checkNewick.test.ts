import { describe, expect, test } from 'vitest'

import { parseMSA, parseNewick, parseTree } from './index.ts'

describe('Newick that is no tree throws, naming the place', () => {
  test.each([
    ['((A,B),(C,D);', /1 of its \( has no \), so the file may be cut short/],
    ['((A:1,B:1):1,(C:1', /2 of its \( have no \)/],
    ['((A,B)),C,D);', /the comma at character 8 is outside/],
    ['(A,B));', /the \) at character 6 closes no \(/],
    ['((A,B)(C,D));', /the \( at character 7 follows a \) with no comma/],
    ['(Homo (human),B);', /the \( at character 7 follows a name/],
    ["(Grevy's zebra,B);", /the ' at character 7 opens a quoted name/],
    ['(A[&rate=1,B);', /the \[ at character 3 opens a comment/],
    ['(A,\nB),\nC;', /the comma on line 2/],
  ])('%j', (text, message) => {
    expect(() => parseNewick(text)).toThrow(message)
  })

  test('a NEXUS file and a web page say what they are', () => {
    expect(() => parseTree('#NEXUS\nbegin trees;')).toThrow(/NEXUS file/)
    expect(() => parseTree('<!doctype html><p>(no)')).toThrow(/web page/)
  })

  test('a tree inside a Stockholm file is checked too', () => {
    const msa = parseMSA(
      '# STOCKHOLM 1.0\n#=GF NH ((A,B),C;\nA AC\nB AC\nC AC\n//\n',
    )
    expect(() => msa.getTree()).toThrow(/Could not read the tree/)
  })
})

test.each([
  '',
  'A;',
  '(A,B)',
  ' (A:0.1,B:0.2)95:0.5;\n',
  '[&R] ((A,B)Foo,C);',
  "('A (x), ''y''',B[&&NHX:S=a(b[c]),d]:1e-3);",
  '(,);',
  '(A,B);\n(C,D);\n',
  '(NA18536 HP0:1,B);',
])('Newick %j still reads', text => {
  expect(() => parseNewick(text)).not.toThrow()
})

test('a tree file opening with a byte order mark or a blank line reads', () => {
  const names = (text: string) => parseTree(text).children?.map(c => c.name)
  expect(names('\uFEFF(A,B);')).toEqual(['A', 'B'])
  expect(
    names(
      '\uFEFF\nBioTreeContainer ::= { fdict { { id 0, name "label" } }, nodes { { id 0 }, { id 1, parent 0, features { { featureid 0, value "A" } } } } }',
    ),
  ).toEqual(['A'])
})
