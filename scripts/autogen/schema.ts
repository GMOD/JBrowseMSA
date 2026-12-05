// packages/lib/schema: a JSON Schema and a markdown reference for the MsaView
// snapshot, the spec shorthand and the MSAViewer props, from their types and
// doc comments

import fs from 'node:fs'

import { formatter, writeFiles } from '@jbrowse/autogen'
import {
  generateSchemas,
  schemaMarkdown,
} from '@jbrowse/autogen/snapshot-schema'
import * as ts from 'typescript6'

const OUT_DIR = 'packages/lib/schema'

function liftedKeys() {
  const file = 'packages/lib/src/liftSpellings.ts'
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  const keys: string[] = []
  const visit = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'liftedKeys'
    ) {
      const collect = (inner: ts.Node) => {
        if (ts.isStringLiteral(inner)) {
          keys.push(inner.text)
        }
        ts.forEachChild(inner, collect)
      }
      collect(node)
    } else {
      ts.forEachChild(node, visit)
    }
  }
  visit(source)
  return keys
}

const retiredKeys = Object.fromEntries(
  liftedKeys().map(key => [
    key,
    'A retired 11.x or 12.x spelling: the model reads it into its 13.0 key on load, and `liftedSpellings` lists it (src/liftSpellings.ts). Write the 13.0 key.',
  ]),
)

const generated = generateSchemas('packages/lib/tsconfig.json', [
  {
    name: 'MsaView',
    file: 'packages/lib/src/model.ts',
    typeName: 'MsaViewStateModel',
    member: 'CreationType',
    title: 'MsaView snapshot',
    description:
      'A snapshot of the MsaView model: the object a shared link, a JBrowse session view, `MSAModelF().create()` and the standalone app restore. The model reads a retired spelling into its current key on load and lists it in `liftedSpellings`, and reads no other key it does not declare, which `dataWarnings` names, so the schema rejects them.',
    retiredKeys,
    omit: ['snapshotInput'],
  },
  {
    name: 'MsaSpec',
    file: 'packages/lib/src/expandSpec.ts',
    typeName: 'MsaSpec',
    title: 'MsaView spec',
    description:
      'An MsaView snapshot that may use the short forms `expandSpec` expands: `msa` and `tree` as a url or the text itself, `query` as the row every highlight, region and column track refers to, and string highlights and regions such as "102-292 DNA-binding". The app\'s `?spec=` parameter and jbrowse-plugin-msaview\'s session spec read it. A snapshot is also a valid spec.',
    extends: 'MsaView',
  },
  {
    name: 'MSAViewerProps',
    file: 'packages/lib/src/components/MSAViewer.tsx',
    typeName: 'MSAViewerProps',
    title: 'MSAViewer props',
    description:
      'The props of the `MSAViewer` React component, which the `<msa-viewer>` element and ggmsaview pass through. Callback props are left out. `viewerSnapshot` turns them into an MsaView snapshot (MsaView.md).',
  },
])

const format = formatter('node_modules/.bin/oxfmt')

writeFiles(
  generated.flatMap(entry => [
    format({
      file: `${OUT_DIR}/${entry.target.name}.schema.json`,
      content: `${JSON.stringify(entry.schema, null, 2)}\n`,
    }),
    format({
      file: `${OUT_DIR}/${entry.target.name}.md`,
      content: schemaMarkdown(
        entry,
        'pnpm autogen',
        generated.find(base => base.target.name === entry.target.extends),
      ),
    }),
  ]),
)
