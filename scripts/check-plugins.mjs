#!/usr/bin/env node
/**
 * Typecheck and unit test the two JBrowse plugins that compose this model
 * against the packages packed from this checkout, so a change that breaks one
 * shows before the release that carries it.
 *
 * Run it after a build: `pnpm build && pnpm check:plugins`. It clones each
 * plugin from GitHub; name repositories to clone others, such as a local
 * checkout holding an unpushed fix:
 *
 *   pnpm check:plugins ~/src/jbrowse-plugin-tview
 */
import { execFile, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

import { pack, publishablePackages } from './check-pack.mjs'

const run = promisify(execFile)

const PLUGINS = [
  'https://github.com/GMOD/jbrowse-plugin-msaview.git',
  'https://github.com/cmdcolin/jbrowse-plugin-tview.git',
]

// what a plugin installs from this workspace; the CLI is not among it
const NOT_INSTALLED = 'react-msaview-cli'

/** a `pnpm-workspace.yaml` block resolving each package to its tarball */
function overridesYaml(outDir) {
  const lines = publishablePackages()
    .map(dir => ({
      dir,
      name: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
        .name,
    }))
    .filter(({ name }) => name !== NOT_INSTALLED)
    .map(({ dir, name }) => `  '${name}': 'file:${pack(dir, outDir)}'`)
  return `\noverrides:\n${lines.join('\n')}\n`
}

async function checkPlugin(source, tmp, overrides) {
  const cwd = fs.mkdtempSync(path.join(tmp, 'plugin-'))
  execFileSync('git', ['clone', '--quiet', '--depth', '1', source, cwd], {
    stdio: 'inherit',
  })
  const { name } = JSON.parse(
    fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'),
  )
  const workspace = path.join(cwd, 'pnpm-workspace.yaml')
  if (/^overrides:/m.test(fs.readFileSync(workspace, 'utf8'))) {
    throw new Error(`${name} has overrides of its own, which this would repeat`)
  }
  fs.appendFileSync(workspace, overrides)
  await run('pnpm', ['install', '--no-frozen-lockfile'], {
    cwd,
    maxBuffer: 1e8,
  })

  // the browser suites, which download a JBrowse nightly, are left out: tview
  // configures them apart, and msaview keeps them in test/, where its unit
  // tests are in src/ and need none of the serial running those do
  const unitTests = fs.existsSync(path.join(cwd, 'vitest.config.e2e.ts'))
    ? ['test']
    : ['exec', 'vitest', 'run', '--fileParallelism', 'src']
  const failed = await Promise.all(
    [['typecheck'], unitTests].map(async args => {
      try {
        await run('pnpm', args, { cwd, maxBuffer: 1e8 })
        return []
      } catch (e) {
        return [`${name}: pnpm ${args.join(' ')}\n${e.stdout}${e.stderr}`]
      }
    }),
  )
  console.log(`${name}: ${failed.flat().length ? 'FAILED' : 'ok'}`)
  return failed.flat()
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-plugins-'))
try {
  const overrides = overridesYaml(tmp)
  const sources = process.argv.slice(2)
  const failed = await Promise.all(
    (sources.length ? sources : PLUGINS).map(source =>
      checkPlugin(source, tmp, overrides),
    ),
  )
  if (failed.flat().length) {
    console.error(`\n${failed.flat().join('\n\n')}`)
    process.exitCode = 1
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
