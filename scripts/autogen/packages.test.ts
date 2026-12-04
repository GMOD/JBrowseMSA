import { readFileSync } from 'node:fs'

import { staleFiles } from '@jbrowse/autogen'
import { expect, test } from 'vitest'

import {
  GENERATOR,
  manifestOf,
  packagesBlocks,
  workspaceDirs,
} from './packages.ts'

test("DEVELOPING.md lists the workspace's packages as their package.json files state them: run pnpm autogen where it does not", () => {
  expect(staleFiles(packagesBlocks(), GENERATOR)).toEqual([])
})

test('every package states a description for that table', () => {
  expect(workspaceDirs().filter(dir => !manifestOf(dir).description)).toEqual(
    [],
  )
})

test('every pnpm command DEVELOPING.md names is a script of a package.json', () => {
  const scripts = new Set(
    ['.', ...workspaceDirs()].flatMap(dir => manifestOf(dir).scripts),
  )
  const builtIn = new Set(['install'])
  expect(
    [
      ...readFileSync('DEVELOPING.md', 'utf8').matchAll(
        /`pnpm (?:--filter \S+ )?([a-z][\w:-]*)/g,
      ),
    ]
      .map(([, script = '']) => script)
      .filter(script => !builtIn.has(script) && !scripts.has(script)),
  ).toEqual([])
})
