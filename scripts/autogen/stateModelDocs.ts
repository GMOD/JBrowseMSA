// packages/lib/apidocs: a page per #stateModel, from the #property, #getter,
// #action and #method doc comments in packages/lib/src

import { formatter, writeFiles } from '@jbrowse/autogen'
import { gitFiles, stateModelPages } from '@jbrowse/autogen/state-model-docs'

const outDir = 'packages/lib/apidocs'

writeFiles(
  stateModelPages({
    files: gitFiles('packages/lib/src'),
    outDir,
    sourceUrl: file => `https://github.com/GMOD/JBrowseMSA/blob/main/${file}`,
    links: [
      '- [Embedding guide](https://gmod.org/JBrowseMSA/embedding) — how to use this model in React, HTML, and R',
      '- [User guide](https://gmod.org/JBrowseMSA/guide) — a tour of the viewer',
    ],
  }).map(formatter('node_modules/.bin/oxfmt')),
  { prune: { dir: outDir, extension: '.md', keep: ['CLAUDE.md'] } },
)
