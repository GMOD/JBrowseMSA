// DEVELOPING.md's table of the workspace's packages, from the name and
// description each package.json states

import { readFileSync, readdirSync } from 'node:fs'

import { code, markdownTable, writeBlocks } from '@jbrowse/autogen'

export const GENERATOR = 'scripts/autogen/packages.ts'
const FILE = 'DEVELOPING.md'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown) => (typeof value === 'string' ? value : '')

export const workspaceDirs = () => [
  ...readdirSync('packages')
    .toSorted()
    .map(dir => `packages/${dir}`),
  'website',
]

export function manifestOf(dir: string) {
  const manifest: unknown = JSON.parse(
    readFileSync(`${dir}/package.json`, 'utf8'),
  )
  const {
    name,
    description,
    private: unpublished,
    scripts,
  } = isRecord(manifest) ? manifest : {}
  return {
    name: text(name),
    description: text(description),
    published: unpublished !== true,
    scripts: isRecord(scripts) ? Object.keys(scripts) : [],
  }
}

export function packagesBlocks() {
  return [
    {
      file: FILE,
      name: 'packages',
      content: markdownTable(
        ['Directory', 'Package', 'On npm', 'What it is'],
        workspaceDirs().map(dir => {
          const { name, description, published } = manifestOf(dir)
          return [
            `[${dir}](${dir}/)`,
            code(name),
            published ? 'yes' : 'no',
            description,
          ]
        }),
      ),
    },
  ]
}

if (import.meta.main) {
  writeBlocks(packagesBlocks(), GENERATOR)
}
