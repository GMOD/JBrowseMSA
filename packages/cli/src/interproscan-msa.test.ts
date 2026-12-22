import { afterEach, expect, test, vi } from 'vitest'

import { chooseBackend, runInterProScan } from './interproscan-msa.ts'
import { DEFAULT_DOCKER_IMAGE } from './runner.ts'

const flags = {
  useLocal: false,
  useDocker: false,
  useSingularity: false,
  dockerImage: DEFAULT_DOCKER_IMAGE,
  singularityImage: `docker://${DEFAULT_DOCKER_IMAGE}`,
  interproscanPath: 'interproscan.sh',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('no flag runs on the EBI API, and a flag names its backend', () => {
  expect(chooseBackend(flags)).toBeUndefined()
  expect(chooseBackend({ ...flags, useLocal: true })).toBe('local')
  expect(chooseBackend({ ...flags, useDocker: true, dataDir: '/data' })).toBe(
    'docker',
  )
  expect(
    chooseBackend({ ...flags, useSingularity: true, dataDir: '/data' }),
  ).toBe('singularity')
})

test.each([
  [{ dataDir: '/data' }, /--interproscan-data needs --docker or --singularity/],
  [{ dockerImage: 'mine:1' }, /--docker-image needs --docker/],
  [{ singularityImage: 'ips.sif' }, /--singularity-image needs --singularity/],
  [{ interproscanPath: '/opt/ips.sh' }, /--interproscan-path needs --local/],
])('%o without its backend flag throws', (given, message) => {
  expect(() => chooseBackend({ ...flags, ...given })).toThrow(message)
})

test('a data directory without its flag sends no sequence', async () => {
  const fetched = vi.fn()
  vi.stubGlobal('fetch', fetched)
  await expect(
    runInterProScan({
      ...flags,
      dataDir: '/data',
      inputFile: 'unread.fasta',
      outputFile: 'unwritten.gff',
      programs: ['PfamA'],
      email: 'user@example.com',
    }),
  ).rejects.toThrow(/the sequences go to the EBI API/)
  expect(fetched).not.toHaveBeenCalled()
})
