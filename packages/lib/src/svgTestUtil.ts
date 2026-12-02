// Shared setup for the tests that drive renderToSvg headlessly.
import { enableStaticRendering } from 'mobx-react'

import { installHeadlessRenderEnv } from './headlessRenderEnv.ts'
import MSAModelF from './model.ts'

type Snapshot = NonNullable<
  Parameters<ReturnType<typeof MSAModelF>['create']>[0]
>

export function installSvgTestEnv(
  contextExtras?: Partial<CanvasRenderingContext2D>,
) {
  enableStaticRendering(true)
  installHeadlessRenderEnv(globalThis, contextExtras)
}

export function createTestModel(snapshot: Omit<Snapshot, 'type'>, width = 800) {
  const model = MSAModelF().create({
    type: 'MsaView',
    msaFormat: 'fasta',
    height: 400,
    ...snapshot,
  })
  model.setWidth(width)
  return model
}

function isViewSnapshot(value: unknown): value is Snapshot {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    value.type === 'MsaView'
  )
}

/**
 * A model from a snapshot written as JSON, the way the app reads a `#data=`
 * link, so a test can load a member the snapshot's type does not declare
 */
export function loadJsonSnapshot(snapshot: Record<string, unknown>) {
  return MSAModelF().create(jsonSnapshot(snapshot))
}

/** a snapshot written as JSON, typed as the model's, for a host's own factory */
export function jsonSnapshot(snapshot: Record<string, unknown>) {
  const parsed: unknown = JSON.parse(
    JSON.stringify({ type: 'MsaView', ...snapshot }),
  )
  return isViewSnapshot(parsed) ? parsed : { type: 'MsaView' as const }
}

// a protein alignment with no two neighbouring cells alike, so any color or
// letter landing in the wrong cell shows up
export function syntheticProteinMsa(rows: number, cols: number) {
  const letters = 'ACDEFGHIKLMNPQRSTVWY'
  return Array.from({ length: rows }, (_, r) => {
    const seq = Array.from(
      { length: cols },
      (_cell, c) => letters[(r * 7 + c * 3) % letters.length],
    ).join('')
    return `>seq${r}\n${seq}`
  }).join('\n')
}
