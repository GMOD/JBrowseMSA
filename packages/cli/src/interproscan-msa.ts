import * as fs from 'node:fs'

import {
  getUngappedSequence,
  interProResponseToGFF,
  parseMSA,
} from 'msa-parsers'

import { runEbiInterProScan } from './ebi-api.ts'
import { DEFAULT_DOCKER_IMAGE, runInterProScanBackend } from './runner.ts'

import type { Backend } from './runner.ts'
import type { MSAFormat } from 'msa-parsers'

export interface InterProScanOptions {
  inputFile: string
  outputFile: string
  useLocal: boolean
  useDocker: boolean
  useSingularity: boolean
  singularityImage: string
  dockerImage: string
  interproscanPath: string
  dataDir?: string
  programs: string[]
  email: string
  format?: MSAFormat
}

/**
 * The run on this machine the flags ask for, or undefined for the EBI API.
 * Throws where an option of a local run comes without its flag, which would
 * send the sequences to EBI.
 */
export function chooseBackend(
  options: Pick<
    InterProScanOptions,
    | 'useLocal'
    | 'useDocker'
    | 'useSingularity'
    | 'singularityImage'
    | 'dockerImage'
    | 'interproscanPath'
    | 'dataDir'
  >,
): Backend | undefined {
  if (options.useSingularity) {
    return 'singularity'
  }
  if (options.useDocker) {
    return 'docker'
  }
  if (options.useLocal) {
    return 'local'
  }
  const localOptions = [
    {
      option: '--interproscan-data',
      given: options.dataDir !== undefined,
      flags: '--docker or --singularity',
    },
    {
      option: '--docker-image',
      given: options.dockerImage !== DEFAULT_DOCKER_IMAGE,
      flags: '--docker',
    },
    {
      option: '--singularity-image',
      given: options.singularityImage !== `docker://${DEFAULT_DOCKER_IMAGE}`,
      flags: '--singularity',
    },
    {
      option: '--interproscan-path',
      given: options.interproscanPath !== 'interproscan.sh',
      flags: '--local',
    },
  ]
  const stray = localOptions.find(({ given }) => given)
  if (stray) {
    throw new Error(
      `${stray.option} needs ${stray.flags}. Without it the sequences go to the EBI API; leave out ${stray.option} to send them there`,
    )
  }
  return undefined
}

export async function runInterProScan(options: InterProScanOptions) {
  const backend = chooseBackend(options)
  const { inputFile, outputFile, programs, email, format } = options

  console.log(`Reading MSA from ${inputFile}...`)
  const msa = parseMSA(fs.readFileSync(inputFile, 'utf8'), 0, format)

  const names = msa.getNames()
  console.log(`Found ${names.length} sequences`)

  const sequences = names
    .map(id => ({ id, seq: getUngappedSequence(msa.getRow(id)) }))
    .filter(s => s.seq.length > 0)

  console.log(`Processing ${sequences.length} non-empty sequences...`)

  const allResults = backend
    ? await runInterProScanBackend({
        sequences,
        backend,
        programs,
        interproscanPath: options.interproscanPath,
        singularityImage: options.singularityImage,
        dockerImage: options.dockerImage,
        dataDir: options.dataDir,
      })
    : await runEbiInterProScan(sequences, programs, email)

  console.log('Converting results to GFF...')
  const gff = interProResponseToGFF(allResults)

  console.log(`Writing output to ${outputFile}...`)
  fs.writeFileSync(outputFile, gff, 'utf8')

  console.log('Done!')
}
