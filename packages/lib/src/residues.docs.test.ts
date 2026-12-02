import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import { expect, test } from 'vitest'

import { normalResidues } from './residues.ts'

import type { Residues } from './residues.ts'

const repo = new URL('../../../', import.meta.url)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function markdownFiles(dir: string): string[] {
  return readdirSync(new URL(dir, repo), { withFileTypes: true }).flatMap(
    entry =>
      entry.isDirectory()
        ? markdownFiles(`${dir}${entry.name}/`)
        : entry.name.endsWith('.md')
          ? [`${dir}${entry.name}`]
          : [],
  )
}

function decodeLink(param: string) {
  const text = param.startsWith('z.')
    ? gunzipSync(
        Buffer.from(
          param.slice(2).replaceAll('-', '+').replaceAll('_', '/'),
          'base64',
        ),
      ).toString()
    : decodeURIComponent(param)
  return parsed(text)
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** the longest prefix of a link's `data=` value that decodes to JSON */
function linkSnapshot(param: string) {
  for (let end = param.length; end > 0; end--) {
    const value = (() => {
      try {
        return decodeLink(param.slice(0, end))
      } catch {
        return undefined
      }
    })()
    if (value !== undefined) {
      return value
    }
  }
  return undefined
}

function snapshotsIn(text: string) {
  const links = [...text.matchAll(/[#?&]data=([^\s"`<>]+)/g)].map(m =>
    linkSnapshot(m[1]!),
  )
  const blocks = [...text.matchAll(/```json\n([\s\S]*?)```/g)].map(
    m => parsed(m[1]!) ?? parsed(`{${m[1]!}}`),
  )
  return [...links, ...blocks].map(value =>
    isRecord(value) && isRecord(value.msaview) ? value.msaview : value,
  )
}

function writtenResidues() {
  const showcase: unknown = JSON.parse(
    readFileSync(new URL('packages/app/src/showcase.json', repo), 'utf8'),
  )
  const entries = isRecord(showcase) ? Object.values(showcase) : []
  return [
    ...['docs/', 'agent-docs/']
      .flatMap(markdownFiles)
      .flatMap(file =>
        snapshotsIn(readFileSync(new URL(file, repo), 'utf8')).map(
          snapshot => [file, snapshot] as const,
        ),
      ),
    ...entries.map(entry => ['showcase.json', entry] as const),
  ].flatMap(([file, value]) => {
    const snapshot =
      isRecord(value) && isRecord(value.snapshot) ? value.snapshot : value
    const residues = isRecord(snapshot) ? snapshot.residues : undefined
    return isRecord(residues) ? [[file, residues] as const] : []
  })
}

function isResidues(value: unknown): value is Residues {
  return (
    isRecord(value) &&
    Object.keys(value).every(key => key === 'encoding' || key === 'letters')
  )
}

test('every docs and showcase snapshot writes residues as the model writes them back', () => {
  const written = writtenResidues()
  expect(written.length).toBeGreaterThan(100)
  for (const [file, residues] of written) {
    expect({ file, residues: isResidues(residues) }).toEqual({
      file,
      residues: true,
    })
    if (isResidues(residues)) {
      expect({ file, residues: normalResidues(residues, {}) }).toEqual({
        file,
        residues,
      })
    }
  }
})

test("each docs/layers.md JSON block writes the snapshot its 'Open this snapshot' link opens", () => {
  const text = readFileSync(new URL('docs/layers.md', repo), 'utf8')
  const urls = new Map(
    [...text.matchAll(/^\[([\w-]+)\]:\s*<?(\S+?)>?$/gm)].map(m => [
      m[1]!,
      m[2]!,
    ]),
  )
  const opened = [
    ...text.matchAll(/\[Open this snapshot in the app\]\[([\w-]+)\]/g),
  ].map(m => {
    const blocks = [
      ...text.slice(0, m.index).matchAll(/```json\n([\s\S]*?)```/g),
    ]
    const block = parsed(blocks.at(-1)?.[1] ?? '')
    const link = linkSnapshot(urls.get(m[1]!)?.split('#data=')[1] ?? '')
    const unwrap = (value: unknown) =>
      isRecord(value) && isRecord(value.msaview) ? value.msaview : value
    return { ref: m[1], block: unwrap(block), link: unwrap(link) }
  })
  expect(opened.length).toBeGreaterThan(5)
  for (const { ref, block, link } of opened) {
    expect({ ref, block }).toEqual({ ref, block: link })
  }
})
