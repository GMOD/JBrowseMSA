// Every generated file, in one run: `pnpm autogen` rewrites them, and
// `pnpm autogen --check` writes nothing and fails on a stale one. A name
// runs only the generators whose name contains it.

import { runAutogen } from '@jbrowse/autogen'

const script = (file: string) => [
  'node',
  '--experimental-strip-types',
  `scripts/autogen/${file}`,
]

runAutogen([
  { name: 'schema', argv: script('schema.ts') },
  { name: 'state-model docs', argv: script('stateModelDocs.ts') },
  { name: 'packages', argv: script('packages.ts') },
])
