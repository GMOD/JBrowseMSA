// Writes schema/*.schema.json and schema/*.md from the types of the MsaView
// snapshot and the MSAViewer props. `--check` writes nothing and fails on a
// stale file.
//
//   pnpm --filter react-msaview schema
//   pnpm --filter react-msaview schema --check

import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'

import * as ts from 'typescript6'

import { generateSchemas, schemaMarkdown } from './snapshotSchema.ts'

const OUT_DIR = 'schema'
const REGENERATE = 'pnpm --filter react-msaview schema'

function liftedKeys() {
  const file = 'src/liftSpellings.ts'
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
    'An 11.x spelling: the model reads it into its 12.0 key on load (src/liftSpellings.ts). Write the 12.0 key.',
  ]),
)

const generated = generateSchemas('tsconfig.json', [
  {
    name: 'MsaView',
    file: 'src/model.ts',
    typeName: 'MsaViewStateModel',
    member: 'CreationType',
    title: 'MsaView snapshot',
    description:
      'A snapshot of the MsaView model: the object a shared link, a JBrowse session view, `MSAModelF().create()` and the standalone app restore. Keys the model does not declare are dropped on load without an error, so the schema rejects them.',
    retiredKeys,
  },
  {
    name: 'MsaSpec',
    file: 'src/expandSpec.ts',
    typeName: 'MsaSpec',
    title: 'MsaView spec',
    description:
      'An MsaView snapshot that may use the short forms `expandSpec` expands: `msa` and `tree` as a url or the text itself, `query` as the row every highlight, region and column track refers to, and string highlights and regions such as "102-292 DNA-binding". The app\'s `?spec=` parameter and jbrowse-plugin-msaview\'s session spec read it. A snapshot is also a valid spec.',
    extends: 'MsaView',
  },
  {
    name: 'MSAViewerProps',
    file: 'src/components/MSAViewer.tsx',
    typeName: 'MSAViewerProps',
    title: 'MSAViewer props',
    description:
      'The props of the `MSAViewer` React component, which the `<msa-viewer>` element and ggmsaview pass through. Callback props are left out. `viewerSnapshot` turns them into an MsaView snapshot (MsaView.md).',
  },
])

const repoRoot = path.resolve('../..')

function formatted(file: string, content: string) {
  return execFileSync(
    path.join(repoRoot, 'node_modules/.bin/oxfmt'),
    [`--stdin-filepath=${path.relative(repoRoot, path.resolve(file))}`],
    { cwd: repoRoot, input: content, encoding: 'utf8' },
  )
}

const files = generated.flatMap(entry => [
  {
    file: path.join(OUT_DIR, `${entry.target.name}.schema.json`),
    content: `${JSON.stringify(entry.schema, null, 2)}\n`,
  },
  {
    file: path.join(OUT_DIR, `${entry.target.name}.md`),
    content: schemaMarkdown(
      entry,
      REGENERATE,
      generated.find(base => base.target.name === entry.target.extends),
    ),
  },
])

const outputs = files.map(({ file, content }) => ({
  file,
  content: formatted(file, content),
}))

if (process.argv.includes('--check')) {
  const stale = outputs.filter(
    ({ file, content }) =>
      !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content,
  )
  for (const { file } of stale) {
    console.error(`${file} is stale: run \`${REGENERATE}\``)
  }
  process.exitCode = stale.length > 0 ? 1 : 0
} else {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const { file, content } of outputs) {
    fs.writeFileSync(file, content)
    console.log(file)
  }
}
