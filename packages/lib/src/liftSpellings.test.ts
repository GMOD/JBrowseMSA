import { getSnapshot } from '@jbrowse/mobx-state-tree'
import { expect, test } from 'vitest'

import { liftClade, liftSpellings } from './liftSpellings.ts'
import MSAModelF from './model.ts'
import { jsonSnapshot, loadJsonSnapshot } from './svgTestUtil.ts'
import { viewerSnapshot } from './viewerSnapshot.ts'

// an 11.3 link's snapshot, read as the app reads a #data= fragment
function load(snapshot: Record<string, unknown>) {
  return loadJsonSnapshot({
    data: { msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE' },
    ...snapshot,
  })
}

function roundTrips(model: ReturnType<typeof load>) {
  const stored = getSnapshot(model)
  expect(getSnapshot(MSAModelF().create(stored))).toEqual(stored)
}

test('legend.labels lifts into scale.names on every color object', () => {
  const model = load({
    encodings: [
      {
        channel: 'rowTint',
        field: 'clade',
        scale: { domain: ['a'], range: ['#e41a1c'] },
        legend: { labels: ['clade A'] },
      },
    ],
    rowPanels: [
      {
        kind: 'strip',
        encoding: {
          fill: {
            field: 'HA',
            scale: { type: 'threshold', domain: [1] },
            legend: { title: 'HA', labels: ['low', 'high'] },
          },
        },
      },
    ],
  })
  expect(getSnapshot(model).rows).toEqual({
    color: {
      field: 'clade',
      scale: { domain: ['a'], range: ['#e41a1c'], names: ['clade A'] },
    },
  })
  expect(getSnapshot(model).rowPanels[0]).toMatchObject({
    encoding: {
      color: {
        field: 'HA',
        scale: { type: 'threshold', domain: [1], names: ['low', 'high'] },
        legend: { title: 'HA' },
      },
    },
  })
  expect(JSON.stringify(getSnapshot(model))).not.toContain('labels')
  roundTrips(model)
})

test('a color object writing both spellings reads scale.names and names legend.labels', () => {
  const model = load({
    encodings: [
      {
        channel: 'rowTint',
        field: 'clade',
        scale: { domain: ['a'], names: ['A'] },
        legend: { labels: ['other'] },
      },
    ],
  })
  expect(model.scaleProblems).toEqual([
    {
      record: 'rows.color',
      rule: 'unread-member',
      slot: 'legend.labels',
      message:
        'legend.labels is the 11.x spelling of scale.names, which the viewer reads in its place',
    },
  ])
})

test('legend.missingLabel lifts into legend.invalid on every color object', () => {
  const model = load({
    encodings: [
      {
        channel: 'tipLabel',
        field: 'year',
        scale: { type: 'linear' },
        legend: { title: 'year', missingLabel: 'undated' },
      },
    ],
    columnTracks: [
      {
        id: 'plddt',
        name: 'pLDDT',
        kind: 'strip',
        data: [90, null],
        encoding: {
          color: {
            scale: { type: 'threshold', domain: [70] },
            legend: { missingLabel: 'unscored' },
          },
        },
      },
    ],
  })
  expect(getSnapshot(model).labels?.encoding?.color).toEqual({
    field: 'year',
    scale: { type: 'linear' },
    legend: { title: 'year', invalid: 'undated' },
  })
  expect(getSnapshot(model).columnTracks?.[0]?.encoding?.color).toEqual({
    scale: { type: 'threshold', domain: [70] },
    legend: { invalid: 'unscored' },
  })
  expect(JSON.stringify(getSnapshot(model))).not.toContain('missingLabel')
  expect(model.scaleProblems).toEqual([])
  roundTrips(model)
})

test('a legend writing missingLabel beside invalid reads invalid and names missingLabel', () => {
  const model = load({
    encodings: [
      {
        channel: 'rowTint',
        field: 'year',
        scale: { type: 'linear' },
        legend: { invalid: 'undated', missingLabel: 'no year' },
      },
    ],
  })
  expect(getSnapshot(model).rows?.color?.legend).toEqual({
    invalid: 'undated',
    missingLabel: 'no year',
  })
  expect(model.scaleProblems).toEqual([
    {
      record: 'rows.color',
      rule: 'unread-member',
      slot: 'legend.missingLabel',
      message:
        'legend.missingLabel is the 11.x spelling of legend.invalid, which the viewer reads in its place',
    },
  ])
})

test('kind lifts into mark on row panels, column tracks and alignment marks', () => {
  const model = load({
    rowPanels: [{ kind: 'strip', encoding: { fill: { field: 'HA' } } }],
    columnTracks: [{ id: 'c', name: 'C', kind: 'bar', values: [1, 2] }],
    marks: [{ kind: 'features', height: 3 }],
  })
  const stored = getSnapshot(model)
  expect(stored.rowPanels).toEqual([
    { mark: 'rect', encoding: { color: { field: 'HA' } } },
  ])
  expect(stored.columnTracks).toEqual([
    { id: 'c', name: 'C', mark: 'bar', values: [1, 2] },
  ])
  expect(stored.marks).toEqual([{ mark: { type: 'features', height: 3 } }])
  expect(model.resolvedRowPanels.map(p => p.mark)).toEqual(['rect'])
  roundTrips(model)
})

test('a features panel under x: "position" or x: "column" lifts to coordinates', () => {
  const model = load({
    rowPanels: [
      { kind: 'features', x: 'position', width: 200 },
      { mark: 'features', x: 'column' },
    ],
  })
  expect(getSnapshot(model).rowPanels).toEqual([
    { mark: 'features', coordinates: 'sequence', width: 200 },
    { mark: 'features', coordinates: 'alignment' },
  ])
  expect(
    model.resolvedRowPanels.map(p => p.mark === 'features' && p.coordinates),
  ).toEqual(['sequence', 'alignment'])
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a features panel writing x beside coordinates draws coordinates and names x', () => {
  const model = load({
    rowPanels: [{ mark: 'features', x: 'position', coordinates: 'alignment' }],
  })
  expect(getSnapshot(model).rowPanels).toEqual([
    { mark: 'features', x: 'position', coordinates: 'alignment' },
  ])
  expect(model.resolvedRowPanels[0]).toMatchObject({
    coordinates: 'alignment',
  })
  expect(model.dataWarnings).toContain(
    'rowPanels[0]: x is the 11.x spelling of coordinates, which the viewer reads in its place',
  )
})

test('x lifts only on a features panel and only from its 11.x values, and another value or coordinates is named', () => {
  const model = load({
    rowPanels: [
      { mark: 'bar', x: 'column', encoding: { x: { field: 'n' } } },
      { mark: 'features', x: 'residue' },
      { mark: 'features', coordinates: 'column' },
    ],
  })
  expect(getSnapshot(model).rowPanels).toEqual([
    { mark: 'bar', x: 'column', encoding: { x: { field: 'n' } } },
    { mark: 'features', x: 'residue' },
    { mark: 'features', coordinates: 'column' },
  ])
  expect(model.dataWarnings).toEqual([
    'rowPanels[0]: x is not read here: the viewer reads mark, encoding, width, name',
    'rowPanels[1]: x is "residue", which is not read: a features panel names its coordinates as alignment or sequence',
    'rowPanels[2]: coordinates is "column", and a features panel\'s coordinates is alignment or sequence, so it draws in sequence',
  ])
})

test('every 11.x encodings channel lifts into its part', () => {
  const model = load({
    data: {
      msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
      tree: '((duck:0.1,chicken:0.1)90:0.1);',
      treeMetadata: JSON.stringify({
        duck: { clade: 'a', strain: 'Anas' },
        chicken: { clade: 'b' },
      }),
    },
    encodings: [
      { channel: 'tipLabel', field: 'clade' },
      { channel: 'rowLabel', field: 'strain' },
      {
        channel: 'rowTint',
        field: 'clade',
        scale: { domain: ['a'], range: ['#ff0000'] },
      },
      { channel: 'branch', field: 'clade' },
      { channel: 'nodePoint', field: 'support' },
      { channel: 'featureFill', field: 'type' },
      { channel: 'featureLabel', field: 'Name' },
    ],
  })
  const stored = getSnapshot(model)
  expect(stored).toMatchObject({
    labels: {
      encoding: { color: { field: 'clade' }, text: { field: 'strain' } },
    },
    rows: {
      color: { field: 'clade', scale: { domain: ['a'], range: ['#ff0000'] } },
    },
    branches: { encoding: { color: { field: 'clade' } } },
    nodes: { encoding: { color: { field: 'support' } } },
    encoding: { color: { field: 'type' }, text: { field: 'Name' } },
  })
  expect(JSON.stringify(stored)).not.toContain('channel')
  expect(model.labelColors?.has('duck')).toBe(true)
  expect(model.labelOf('duck')).toBe('Anas')
  expect(model.rowColors?.[0]).toBe('rgba(255, 0, 0, 0.25)')
  expect(model.branchColors?.size).toBeGreaterThan(0)
  expect(model.nodeColors?.size).toBe(1)
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('rowTint lifts into rows.color beside the rows rowTransform lifts into', () => {
  const model = load({
    encodings: [{ channel: 'rowTint', field: 'clade' }],
    rowTransform: { sort: [{ field: 'clade' }] },
    treeOrder: 'ladderize',
  })
  expect(getSnapshot(model).rows).toEqual({
    sort: [{ field: 'clade' }],
    color: { field: 'clade' },
    tree: { order: 'ladderize' },
  })
  roundTrips(model)
})

test('a repeated 11.x channel keeps the first entry, and a notice names the repeat', () => {
  const model = load({
    encodings: [
      { channel: 'featureLabel', field: 'Name' },
      { channel: 'rowTint', field: 'clade' },
      { channel: 'branch', field: 'clade' },
      { channel: 'rowTint', field: 'host' },
      { channel: 'rowLabelColor', field: 'clade' },
    ],
  })
  expect(getSnapshot(model).rows).toEqual({ color: { field: 'clade' } })
  expect(model.dataWarnings).toEqual([
    'encodings[3] repeats rowTint, and the viewer reads encodings[1]',
    'encodings[4]: channel "rowLabelColor" is not one of the 11.x channels tipLabel, rowLabel, rowTint, branch, nodePoint, featureFill, featureLabel, so nothing reads it',
  ])
  roundTrips(model)
})

test('a part written beside encodings wins per member, and a notice names the 11.x entry', () => {
  const model = load({
    labels: { encoding: { color: { value: '#123456' } } },
    encodings: [
      { channel: 'tipLabel', field: 'clade' },
      { channel: 'rowLabel', field: 'strain' },
    ],
    nodes: { show: true },
    drawNodeBubbles: false,
    drawNodeLabels: true,
  })
  expect(getSnapshot(model)).toMatchObject({
    labels: {
      encoding: { color: { value: '#123456' }, text: { field: 'strain' } },
    },
    nodes: { show: true, labels: { show: true } },
  })
  expect(model.dataWarnings).toEqual([
    'encodings[0] is the 11.x spelling of labels.encoding.color, which the viewer reads in its place',
    'drawNodeBubbles is the 11.x spelling of nodes.show, which the viewer reads in its place',
  ])
  roundTrips(model)
})

test('drawNodeBubbles and drawNodeLabels lift into nodes', () => {
  const model = load({ drawNodeBubbles: false, drawNodeLabels: true })
  expect(getSnapshot(model).nodes).toEqual({
    show: false,
    labels: { show: true },
  })
  expect(model.nodesShown).toBe(false)
  expect(model.nodeLabelsShown).toBe(true)
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('subFeatureRows lifts into a piled default mark, and a position of identity to pile', () => {
  const model = load({
    subFeatureRows: true,
    rowPanels: [
      { kind: 'features', coordinates: 'alignment', position: 'identity' },
    ],
    columnTracks: [
      {
        id: 'f',
        name: 'F',
        kind: 'features',
        features: [{ start: 1, end: 2 }],
        position: 'identity',
      },
    ],
  })
  const stored = getSnapshot(model)
  expect(stored.marks).toEqual([{ mark: 'features', position: 'pile' }])
  expect(stored).not.toHaveProperty('subFeatureRows')
  expect(stored.rowPanels[0]).toMatchObject({ position: 'pile' })
  expect(stored.columnTracks?.[0]).toMatchObject({ position: 'pile' })
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
  const unpiled = load({ subFeatureRows: false })
  expect(getSnapshot(unpiled).marks).toBeUndefined()
  expect(unpiled.dataWarnings).toEqual([])
})

test('subFeatureRows lifts onto every written mark', () => {
  const model = load({
    subFeatureRows: true,
    marks: [
      { kind: 'features', filter: [{ field: 'type', oneOf: ['gene'] }] },
      { mark: 'features' },
    ],
  })
  expect(getSnapshot(model).marks).toEqual([
    {
      mark: 'features',
      filter: [{ field: 'type', oneOf: ['gene'] }],
      position: 'pile',
    },
    { mark: 'features', position: 'pile' },
  ])
  expect(model.alignmentMarks.map(mark => mark.position)).toEqual([
    'pile',
    'pile',
  ])
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a record writing both spellings draws the 12.0 one and names the 11.x one', () => {
  const model = load({
    rowPanels: [
      { mark: 'rect', kind: 'bar', encoding: { fill: { field: 'HA' } } },
    ],
    marks: [{ mark: 'features', kind: 'features' }],
  })
  expect(model.resolvedRowPanels.map(p => p.mark)).toEqual(['rect'])
  expect(model.dataWarnings).toContain(
    'rowPanels[0]: kind is the 11.x spelling of mark, which the viewer reads in its place',
  )
  expect(model.markProblems.map(p => p.slot)).toEqual(['kind'])
})

test('encoding.fill lifts to encoding.color, and the featureFill channel to the top-level encoding.color', () => {
  const model = load({
    encodings: [{ channel: 'featureFill', field: 'type' }],
    rowPanels: [{ mark: 'rect', encoding: { fill: { field: 'HA' } } }],
    columnTracks: [
      {
        id: 'f',
        name: 'F',
        mark: 'features',
        features: [{ start: 1, end: 2 }],
        encoding: { fill: { field: 'type' } },
      },
    ],
    marks: [{ mark: 'features', encoding: { fill: { value: '#333333' } } }],
  })
  const stored = getSnapshot(model)
  expect(stored.encoding).toEqual({ color: { field: 'type' } })
  expect(stored.rowPanels).toEqual([
    { mark: 'rect', encoding: { color: { field: 'HA' } } },
  ])
  expect(stored.columnTracks?.[0]).toMatchObject({
    encoding: { color: { field: 'type' } },
  })
  expect(stored.marks).toEqual([
    { mark: 'features', encoding: { color: { value: '#333333' } } },
  ])
  expect(JSON.stringify(stored)).not.toContain('fill')
  roundTrips(model)
})

test("a row panel's header lifts to name", () => {
  const model = load({
    rowPanels: [
      { kind: 'strip', encoding: { fill: { field: 'HA' } }, header: 'HA' },
    ],
  })
  expect(getSnapshot(model).rowPanels).toEqual([
    { mark: 'rect', encoding: { color: { field: 'HA' } }, name: 'HA' },
  ])
  expect(model.resolvedRowPanels[0]?.header).toBe('HA')
  roundTrips(model)
})

test("a column track's bare color lifts into its color object, and is left out beside one", () => {
  const model = load({
    columnTracks: [
      { id: 'b', name: 'B', kind: 'bar', values: [1], color: 'red' },
      {
        id: 'f',
        name: 'F',
        kind: 'features',
        features: [{ start: 1, end: 2 }],
        color: 'blue',
      },
      {
        id: 'c',
        name: 'C',
        mark: 'bar',
        values: [1],
        color: 'red',
        encoding: { color: { value: 'green' } },
      },
      {
        id: 'd',
        name: 'D',
        kind: 'bar',
        values: [1],
        color: 'red',
        encoding: { fill: { value: 'green' } },
      },
    ],
  })
  expect(getSnapshot(model).columnTracks).toEqual([
    {
      id: 'b',
      name: 'B',
      mark: 'bar',
      values: [1],
      encoding: { color: { value: 'red' } },
    },
    {
      id: 'f',
      name: 'F',
      mark: 'features',
      features: [{ start: 1, end: 2 }],
      encoding: { color: { value: 'blue' } },
    },
    {
      id: 'c',
      name: 'C',
      mark: 'bar',
      values: [1],
      encoding: { color: { value: 'green' } },
    },
    {
      id: 'd',
      name: 'D',
      mark: 'bar',
      values: [1],
      encoding: { color: { value: 'green' } },
    },
  ])
  expect(model.columnTrackColors.get('c')?.columns).toEqual(['green'])
  expect(model.dataWarnings).toEqual([
    "columnTracks[2]: color is a spec's shorthand and the 12.x snapshot spelling of encoding.color.value, and the track writes encoding.color, which the viewer reads in its place",
    "columnTracks[3]: color is a spec's shorthand and the 12.x snapshot spelling of encoding.color.value, and the track writes encoding.color, which the viewer reads in its place",
  ])
  const reopened = MSAModelF().create(getSnapshot(model))
  expect(reopened.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a bare color on an alignment mark or a row panel, which 11.x never read, paints nothing and is named', () => {
  const model = load({
    marks: [{ kind: 'features', color: '#ff0000' }],
    rowPanels: [{ kind: 'features', color: '#ff0000' }],
  })
  const stored = getSnapshot(model)
  expect(stored.marks).toEqual([{ mark: 'features', color: '#ff0000' }])
  expect(stored.rowPanels).toEqual([{ mark: 'features', color: '#ff0000' }])
  expect(model.markProblems.map(p => `${p.record}.${p.slot}`)).toEqual([
    'marks[0].color',
  ])
  expect(model.dataWarnings).toContain(
    'rowPanels[0]: color is not read here: the viewer reads mark, encoding, coordinates, width, name, filter, transform, position',
  )
})

test('a top-level key no property reads is named, as is subFeatureRows beside a mark writing its own position', () => {
  const model = load({
    subFeatureRows: true,
    marks: [{ mark: 'features', position: 'overlap' }, { mark: 'features' }],
    colourScheme: 'clustal',
    bgColor: false,
  })
  expect(model.alignmentMarks.map(mark => mark.position)).toEqual([
    'overlap',
    'pile',
  ])
  expect(model.dataWarnings).toEqual([
    'colourScheme is no property of the view, so nothing reads it',
    'subFeatureRows is the 11.x spelling of marks[].position, and marks[0] writes its own position, which the viewer reads in its place',
  ])
  expect(getSnapshot(model)).not.toHaveProperty('snapshotInput')
  roundTrips(model)
  expect(MSAModelF().create(getSnapshot(model)).dataWarnings).toEqual([])
})

test('turnedOffTracks and trackHeights lift into one tracks entry per track id', () => {
  const model = load({
    turnedOffTracks: { conservation: true, 'sequence-logo': false },
    trackHeights: { bar: 90, logo: 60, 'own:t': 30 },
    columnTracks: [{ id: 't', name: 'T', kind: 'bar', values: [1, 2] }],
  })
  const stored = getSnapshot(model)
  expect(stored.tracks).toEqual({
    conservation: { show: false, height: 90 },
    'property-conservation': { height: 90 },
    'sequence-logo': { show: true, height: 60 },
    t: { height: 30 },
  })
  expect(stored).not.toHaveProperty('turnedOffTracks')
  expect(stored).not.toHaveProperty('trackHeights')
  expect(model.shownTracks.map(t => t.model.id)).toContain('sequence-logo')
  expect(model.shownTracks.map(t => t.model.id)).not.toContain('conservation')
  const height = (id: string) =>
    model.allTracks.find(t => t.model.id === id)?.model.height
  expect([
    height('conservation'),
    height('property-conservation'),
    height('sequence-logo'),
    height('t'),
  ]).toEqual([90, 90, 60, 30])
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('tracks is keyed by the track id for show and height, and a key no track has is named', () => {
  const model = load({
    tracks: {
      conservation: { height: 90 },
      'own:t': { show: false },
      t: { show: false, color: 'red' },
      logo: true,
    },
    trackHeights: { strip: 20 },
    columnTracks: [{ id: 't', name: 'T', mark: 'bar', values: [1, 2] }],
  })
  const height = (id: string) =>
    model.allTracks.find(t => t.model.id === id)?.model.height
  expect(height('conservation')).toBe(90)
  expect(model.shownTracks.map(t => t.model.id)).not.toContain('t')
  expect(model.dataWarnings).toEqual([
    'tracks.own:t names no track of this view, so nothing reads it; the tracks are t, conservation, property-conservation, sequence-logo, position-ruler',
    'trackHeights.strip names no track: 11.x keyed a height by bar, logo, arc or own:<id>, so nothing reads it',
    'tracks.t: color is not read here: the viewer reads show, height',
    'tracks.logo is true, and a tracks entry is {show, height}, so nothing reads it',
    'trackHeights is the 11.x spelling of tracks, which the viewer reads in its place',
  ])
})

test('a tracks key naming a built-in track is never named, whether or not the data makes the track', () => {
  const dna = { msa: '>a\nACGTACGT\n>b\nACGAACGT' }
  const lifted = [
    load({ data: dna, trackHeights: { bar: 60 } }),
    load({ data: dna, turnedOffTracks: { 'property-conservation': true } }),
    load({ trackHeights: { arc: 70 } }),
  ]
  for (const model of lifted) {
    expect(model.dataWarnings).toEqual([])
    model.reset()
    expect(model.dataWarnings).toEqual([])
  }

  const menuMade = load({
    data: dna,
    relativeTo: 'a',
    highlights: [{ start: 2, end: 4 }],
  })
  menuMade.setTracksShown(['reference-row', 'highlight-brackets'], false)
  menuMade.drawRelativeTo(undefined)
  menuMade.setHighlights([])
  expect(Object.keys(getSnapshot(menuMade).tracks)).toEqual([
    'reference-row',
    'highlight-brackets',
  ])
  expect(menuMade.dataWarnings).toEqual([])
})

test('a tracks key on a view drawing no track is named without a track list', () => {
  const model = loadJsonSnapshot({
    data: { tree: '(a:1,b:2);' },
    tracks: { mine: { show: false } },
  })
  expect(model.allTracks).toEqual([])
  expect(model.dataWarnings).toEqual([
    'tracks.mine names no track of this view, so nothing reads it',
  ])
})

test('a part member of the wrong type is named and reads as the default', () => {
  const model = load({
    data: { msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE', tree: '(duck,chicken);' },
    labels: { show: 'no', align: 'center' },
    branches: { show: 'no', lengths: 0 },
    nodes: { show: 1, labels: { show: 'yes' } },
    overview: { show: 'yes', height: '90' },
    residues: { letters: { show: 'no' } },
  })
  expect([
    model.labelsShown,
    model.labelsAlign,
    model.branchesShown,
    model.branchLengths,
    model.nodesShown,
    model.nodeLabelsShown,
    model.overviewShown,
    model.overviewHeight,
    model.lettersShown,
  ]).toEqual([true, 'left', true, true, true, false, false, 120, true])
  model.setOverviewShown(true)
  expect(model.treeOverviewHeight).toBe(120)
  expect(model.dataWarnings).toEqual([
    'labels: show is "no", and show is true or false, so the viewer reads the default',
    'labels: align is "center", and align is "left" or "right", so the viewer reads the default',
    'branches: show is "no", and show is true or false, so the viewer reads the default',
    'branches: lengths is 0, and lengths is true or false, so the viewer reads the default',
    'nodes: show is 1, and show is true or false, so the viewer reads the default',
    'nodes.labels: show is "yes", and show is true or false, so the viewer reads the default',
    'overview: height is "90", and height is a number, so the viewer reads the default',
    'residues.letters: show is "no", and show is true or false, so the viewer reads the default',
  ])
})

test('a part that is no object is named and reads as the default', () => {
  const model = load({ branches: 'no', overview: 5 })
  expect([model.branchesShown, model.overviewShown]).toEqual([true, false])
  expect(model.dataWarnings).toEqual([
    'branches is "no", and branches is an object, so the viewer reads the default',
    'overview is 5, and overview is an object, so the viewer reads the default',
  ])
})

test('liftedSpellings names each 11.x member the load read, with its 12.0 spelling', () => {
  const model = load({
    drawTree: false,
    drawLabels: true,
    treeOrder: 'ladderize',
    rowTransform: { sort: [{ field: 'year' }], facet: 'host' },
    encodings: [{ channel: 'tipLabel', value: 'red' }],
    subFeatureRows: true,
    bgColor: false,
    turnedOffTracks: { conservation: true },
    showTreeOverview: true,
    overview: { show: false },
  })
  expect(model.liftedSpellings).toEqual([
    { from: 'encodings[0]', to: 'labels.encoding.color' },
    { from: 'bgColor', to: 'residues' },
    { from: 'turnedOffTracks', to: 'tracks' },
    { from: 'rowTransform.sort', to: 'rows.sort' },
    { from: 'rowTransform.facet', to: 'facet' },
    { from: 'treeOrder', to: 'rows.tree.order' },
    { from: 'drawLabels', to: 'labels.show' },
    { from: 'drawTree', to: 'branches.show' },
    { from: 'subFeatureRows', to: 'marks[].position' },
  ])
  expect(model.dataWarnings).toEqual([
    'showTreeOverview is the 11.x spelling of overview.show, which the viewer reads in its place',
  ])
  expect(MSAModelF().create(getSnapshot(model)).liftedSpellings).toEqual([])
  expect(load({}).liftedSpellings).toEqual([])
})

test('a snapshot writing its own snapshotInput is lifted, and the written one replaced', () => {
  const model = load({
    snapshotInput: { keys: [], notes: ['written by hand'] },
    drawTree: false,
    nosuchkey: 1,
  })
  expect(model.branchesShown).toBe(false)
  expect(model.dataWarnings).toEqual([
    'nosuchkey is no property of the view, so nothing reads it',
  ])
})

test('a rows, rows.tree or facet member the viewer does not read is named', () => {
  const model = load({
    rows: { facet: 'clade', tree: { order: 'input', reroot: true } },
    facet: { field: 'clade', order: 'descending' },
  })
  expect(model.dataWarnings).toEqual([
    'rows: facet is not read here: the viewer reads filter, sort, color, tree',
    'rows.tree: reroot is not read here: the viewer reads order, root',
    'facet: order is not read here: the viewer reads field, sort, labelDirection',
  ])
})

test('tracks written beside turnedOffTracks is read, and the 11.x key named', () => {
  const model = load({
    tracks: { conservation: { show: false } },
    turnedOffTracks: { 'property-conservation': true },
  })
  expect(getSnapshot(model).tracks).toEqual({ conservation: { show: false } })
  expect(model.dataWarnings).toEqual([
    'turnedOffTracks is the 11.x spelling of tracks, which the viewer reads in its place',
  ])
  roundTrips(model)
})

test('rowTransform, treeOrder and treeRoot lift into rows and facet', () => {
  const model = load({
    data: {
      msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE\n>goose\nMKAANSE',
      tree: '((duck,chicken),goose);',
      treeMetadata: JSON.stringify({
        duck: { host: 'duck', year: '2015' },
        chicken: { host: 'chicken', year: '2009' },
        goose: { host: 'goose', year: '2012' },
      }),
    },
    rowTransform: {
      filter: [{ field: 'year', gte: 2010 }],
      sort: [{ field: 'year', order: 'descending' }],
      facet: { field: 'host', sort: ['goose'] },
    },
    treeOrder: 'ladderize',
    treeRoot: { outgroup: ['goose'] },
  })
  const stored = getSnapshot(model)
  expect(stored.rows).toEqual({
    filter: [{ field: 'year', gte: 2010 }],
    sort: [{ field: 'year', order: 'descending' }],
    tree: { order: 'ladderize', root: { outgroup: ['goose'] } },
  })
  expect(stored.facet).toEqual({ field: 'host', sort: ['goose'] })
  expect(stored).not.toHaveProperty('rowTransform')
  expect(stored).not.toHaveProperty('treeOrder')
  expect(stored).not.toHaveProperty('treeRoot')
  expect(model.treeOrder).toBe('ladderize')
  expect(model.rowNames).toEqual(['goose', 'duck'])
  expect(model.dataWarnings).toEqual([
    'The tree sets the row order, so the field keys of rows.sort are not applied',
  ])
  roundTrips(model)
})

test('treeOrder alone lifts into rows.tree.order', () => {
  const model = load({ treeOrder: 'input' })
  expect(getSnapshot(model).rows).toEqual({ tree: { order: 'input' } })
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a facet field name is stored as { field }', () => {
  const model = load({ facet: 'host' })
  expect(getSnapshot(model).facet).toEqual({ field: 'host' })
  roundTrips(model)
})

test('rows written beside rowTransform, treeOrder and treeRoot takes each member it leaves out, and facet beside rowTransform.facet is read', () => {
  const model = load({
    data: {
      msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
      treeMetadata: JSON.stringify({
        duck: { clade: 'a', host: 'wild' },
        chicken: { clade: 'b', host: 'poultry' },
      }),
    },
    rows: { sort: ['chicken'] },
    facet: { field: 'host' },
    rowTransform: { filter: [{ field: 'host', valid: true }], facet: 'year' },
    treeOrder: 'input',
    treeRoot: 'midpoint',
  })
  const stored = getSnapshot(model)
  expect(stored.rows).toEqual({
    filter: [{ field: 'host', valid: true }],
    sort: ['chicken'],
    tree: { order: 'input', root: 'midpoint' },
  })
  expect(stored.facet).toEqual({ field: 'host' })
  expect(model.dataWarnings).toEqual([
    'rowTransform.facet is the 11.x spelling of facet, which the viewer reads in its place',
  ])
  roundTrips(model)
})

test("a text track's data lifts to values", () => {
  const model = load({
    columnTracks: [{ id: 'f', name: 'Frame', kind: 'text', data: '1231231' }],
  })
  expect(getSnapshot(model).columnTracks).toEqual([
    { id: 'f', name: 'Frame', mark: 'text', values: '1231231' },
  ])
  expect(model.columnTrackContent.get('f')?.data).toBe('1231231')
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a text track writing data beside values draws values and names data', () => {
  const model = load({
    columnTracks: [
      {
        id: 'f',
        name: 'Frame',
        mark: 'text',
        data: 'xxxxxxx',
        values: '1231231',
      },
    ],
  })
  expect(model.columnTrackContent.get('f')?.data).toBe('1231231')
  expect(model.dataWarnings).toEqual([
    'columnTracks[0]: data is the 11.x spelling of values, which the viewer reads in its place',
  ])
  roundTrips(model)
})

const sizes = {
  data: {
    msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
    treeMetadata: JSON.stringify({ duck: { n: 1 }, chicken: { n: 2 } }),
  },
}

test("a point panel's size lifts to encoding.size, as a bare encoding.size does", () => {
  const model = load({
    ...sizes,
    rowPanels: [
      { kind: 'point', encoding: { x: { field: 'n' } }, size: 9 },
      { mark: 'point', encoding: { x: { field: 'n' }, size: 4 } },
    ],
  })
  expect(getSnapshot(model).rowPanels).toEqual([
    { mark: 'point', encoding: { x: { field: 'n' }, size: { value: 9 } } },
    { mark: 'point', encoding: { x: { field: 'n' }, size: { value: 4 } } },
  ])
  expect(
    model.resolvedRowPanels.map(p => (p.mark === 'point' ? p.size : 0)),
  ).toEqual([9, 4])
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a point panel writing size beside encoding.size draws encoding.size and names size', () => {
  const model = load({
    ...sizes,
    rowPanels: [
      {
        mark: 'point',
        encoding: { x: { field: 'n' }, size: { value: 4 } },
        size: 9,
      },
    ],
  })
  expect(
    model.resolvedRowPanels.map(p => (p.mark === 'point' ? p.size : 0)),
  ).toEqual([4])
  expect(model.dataWarnings).toEqual([
    'rowPanels[0]: size is the 11.x spelling of encoding.size, which the viewer reads in its place',
  ])
  roundTrips(model)
})

test("a column track's arc and strip marks lift to link and rect, as a row panel's strip does", () => {
  const model = load({
    columnTracks: [
      { id: 'l', name: 'L', kind: 'arc', arcs: [{ start: 1, end: 4 }] },
      { id: 'r', name: 'R', kind: 'strip', values: [1, 2] },
    ],
    rowPanels: [{ kind: 'strip', encoding: { fill: { field: 'HA' } } }],
  })
  const stored = getSnapshot(model)
  expect(stored.columnTracks).toEqual([
    { id: 'l', name: 'L', mark: 'link', arcs: [{ start: 1, end: 4 }] },
    { id: 'r', name: 'R', mark: 'rect', values: [1, 2] },
  ])
  expect(stored.rowPanels).toEqual([
    { mark: 'rect', encoding: { color: { field: 'HA' } } },
  ])
  expect(model.columnTrackModels.map(t => t.model.kind)).toEqual([
    'link',
    'rect',
  ])
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test("the base-pair track's 11.x trackHeights key arc lifts to tracks.base-pairs", () => {
  const model = load({ trackHeights: { arc: 70 } })
  expect(getSnapshot(model).tracks).toEqual({ 'base-pairs': { height: 70 } })
  expect(model.trackHeight('link', 'base-pairs')).toBe(70)
  roundTrips(model)
})

test("a clade's highlight mark lifts to band, and its collapse, focus and rotate marks to op", () => {
  const mrca = ['duck', 'chicken']
  const model = load({
    clades: [
      { mrca, tips: 2, mark: 'highlight', label: 'birds' },
      { mrca, tips: 2, mark: 'collapse' },
      { mrca, tips: 2, mark: 'focus' },
      { mrca, tips: 2, mark: 'rotate' },
      { mrca, tips: 2, mark: 'bracket' },
    ],
  })
  expect(getSnapshot(model).clades).toEqual([
    { mrca, tips: 2, mark: 'band', label: 'birds' },
    { mrca, tips: 2, op: 'collapse' },
    { mrca, tips: 2, op: 'focus' },
    { mrca, tips: 2, op: 'rotate' },
    { mrca, tips: 2, mark: 'bracket' },
  ])
  expect(model.dataWarnings).toEqual([])
  roundTrips(model)
})

test('a clade writing an 11.x op mark beside op applies op and names the mark', () => {
  const model = load({
    clades: [
      { mrca: ['duck', 'chicken'], tips: 2, mark: 'collapse', op: 'rotate' },
    ],
  })
  expect(getSnapshot(model).clades).toEqual([
    { mrca: ['duck', 'chicken'], tips: 2, mark: 'collapse', op: 'rotate' },
  ])
  expect(model.dataWarnings).toEqual([
    'clades[0]: mark "collapse" is the 11.x spelling of op, which the viewer reads in its place',
  ])
  roundTrips(model)
})

test('liftClade, which the clades property applies on load and in setClades, lifts an 11.x clade', () => {
  const mrca = ['duck', 'chicken']
  expect(
    [
      { mrca, tips: 2, mark: 'highlight' },
      { mrca, tips: 2, mark: 'collapse' },
    ].map(liftClade),
  ).toEqual([
    { mrca, tips: 2, mark: 'band' },
    { mrca, tips: 2, op: 'collapse' },
  ])
})

const residueGff =
  '##gff-version 3\nduck\tsrc\tDomain\t1\t3\t.\t.\t.\tName=Kinase'

const residueLifts = [
  {
    name: 'the default residueColor',
    old: { residueColor: {} },
    residues: undefined,
  },
  {
    name: 'an explicit default channel',
    old: { residueColor: { channel: 'fill', field: 'feature' } },
    residues: undefined,
  },
  {
    name: 'field: "feature"',
    old: { residueColor: { field: 'feature', scale: { scheme: 'clustal' } } },
    residues: { encoding: { fill: { scale: { scheme: 'clustal' } } } },
  },
  {
    name: 'channel: "color"',
    old: { residueColor: { channel: 'color', scale: { scheme: 'clustal' } } },
    residues: { encoding: { color: { scale: { scheme: 'clustal' } } } },
  },
  {
    name: 'field: "residue"',
    old: { residueColor: { field: 'residue' } },
    residues: { encoding: { fill: { field: 'letter' } } },
  },
  {
    name: 'a scheme',
    old: { residueColor: { scale: { scheme: 'clustalx_protein_dynamic' } } },
    residues: {
      encoding: { fill: { scale: { scheme: 'clustalx_protein_dynamic' } } },
    },
  },
  {
    name: 'a scheme beside a GFF the marks draw',
    old: {
      data: { msa: '>duck\nMKAANSE', gff: residueGff },
      residueColor: { scale: { scheme: 'clustal' } },
    },
    residues: { encoding: { fill: { scale: { scheme: 'clustal' } } } },
  },
  {
    name: 'the default scheme',
    old: { residueColor: { scale: { scheme: 'maeditor' } } },
    residues: undefined,
  },
  {
    name: 'a domain and range',
    old: {
      residueColor: {
        field: 'residue',
        scale: { domain: ['K', 'D'], range: ['#1f77b4', '#d62728'] },
      },
    },
    residues: {
      encoding: {
        fill: {
          field: 'letter',
          scale: { domain: ['K', 'D'], range: ['#1f77b4', '#d62728'] },
        },
      },
    },
  },
  {
    name: 'the keys before residueColor',
    old: {
      bgColor: false,
      colorSchemeName: 'lesk',
      customColorScheme: { K: '#1f77b4' },
      domainFill: false,
    },
    residues: {
      encoding: {
        color: {
          scale: { scheme: 'lesk', domain: ['K'], range: ['#1f77b4'] },
        },
      },
    },
  },
  {
    name: 'domainFill: false',
    old: { domainFill: false },
    residues: { encoding: { fill: { field: 'letter' } } },
  },
  {
    name: 'a residueColor member over the older key holding it',
    old: {
      bgColor: false,
      colorSchemeName: 'lesk',
      residueColor: { channel: 'fill', scale: { scheme: 'flower' } },
    },
    residues: { encoding: { fill: { scale: { scheme: 'flower' } } } },
  },
]

test.each(residueLifts)(
  '11.x $name lifts into residues',
  ({ old, residues }) => {
    const model = load(old)
    expect(getSnapshot(model).residues).toEqual(residues)
    expect(model.dataWarnings).toEqual([])
    const snap = JSON.stringify(getSnapshot(model))
    for (const key of [
      'residueColor',
      'bgColor',
      'colorSchemeName',
      'customColorScheme',
      'domainFill',
    ]) {
      expect(snap).not.toContain(key)
    }
    roundTrips(model)
  },
)

const dnaHost = MSAModelF({
  defaults: {
    residues: {
      encoding: {
        fill: { field: 'letter', scale: { scheme: 'jbrowse_dna' } },
      },
    },
  },
})

// what 11.3 drew for each saved residueColor on a host whose 11.x default
// was {field: 'residue', scale: {scheme: 'jbrowse_dna'}}
const dnaHostLifts = [
  {
    residueColor: { channel: 'color' },
    fill: undefined,
    color: { field: 'letter', scheme: 'jbrowse_dna' },
  },
  {
    residueColor: { field: 'residue' },
    fill: { field: 'letter', scheme: 'jbrowse_dna' },
    color: undefined,
  },
  {
    residueColor: { scale: { scheme: 'maeditor' } },
    fill: { field: 'letter', scheme: 'maeditor' },
    color: undefined,
  },
  {
    residueColor: { field: 'feature' },
    fill: { field: 'feature', scheme: 'jbrowse_dna' },
    color: undefined,
  },
]

test.each(dnaHostLifts)(
  'an 11.x $residueColor under a host default draws as 11.3 drew it',
  ({ residueColor, fill, color }) => {
    const model = dnaHost.create(
      jsonSnapshot({ data: { msa: '>a\nACGT' }, residueColor }),
    )
    expect(model.resolvedResidues.fill).toMatchObject(fill ?? {})
    expect(model.resolvedResidues.fill === undefined).toBe(fill === undefined)
    expect(model.resolvedResidues.color).toMatchObject(color ?? {})
    expect(model.resolvedResidues.color === undefined).toBe(color === undefined)
  },
)

test('an 11.x scheme beside a GFF keeps the scheme for the logo, and shows it with the overlay off', () => {
  const model = load({
    data: { msa: '>duck\nMKAANSE', gff: residueGff },
    residueColor: { scale: { scheme: 'clustal' } },
  })
  model.setWidth(800)
  expect(model.cellsFilledBy).toBe('marks')
  expect(model.resolvedResidues.fill?.scheme).toBe('clustal')
  model.setShowDomains(false)
  expect(model.cellsFilledBy).toBe('residues')
})

test('a snapshot writing residueColor beside residues keeps residues and names residueColor', () => {
  const residues = {
    encoding: { color: { field: 'letter', scale: { scheme: 'lesk' } } },
  }
  const model = load({
    residues,
    residueColor: { field: 'residue', scale: { scheme: 'clustal' } },
    colorSchemeName: 'flower',
  })
  expect(getSnapshot(model).residues).toEqual(residues)
  expect(model.dataWarnings).toEqual([
    'residueColor is the 11.x spelling of residues, which the viewer reads in its place',
    'colorSchemeName is the 11.x spelling of residues, which the viewer reads in its place',
  ])
  roundTrips(model)
})

test('a residues member the viewer does not read is named', () => {
  const model = load({
    residues: {
      encoding: {
        fill: { field: 'letter', scale: { scheme: 'lesk', type: 'ordinal' } },
        channel: 'color',
      },
    },
  })
  expect(model.dataWarnings).toEqual([
    'residues.encoding: channel is not read here: the viewer reads fill, color',
    'residues.encoding.fill.scale: type is not read here: the viewer reads scheme, domain, range',
  ])
})

test('the 11.x props ggmsaview sends reach the lift through MSAViewer, the CLI and the widgets', () => {
  const props = {
    msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
    tree: '(duck:0.1,chicken:0.2);',
    rowData: { duck: { clade: 'a' }, chicken: { clade: 'b' } },
    residueColor: { field: 'residue', scale: { scheme: 'clustal' } },
    encodings: [{ channel: 'tipLabel', field: 'clade' }],
    rowTransform: { filter: [{ field: 'clade', oneOf: ['a', 'b'] }] },
    treeOrder: 'ladderize',
    treeRoot: 'midpoint',
  }
  const model = MSAModelF().create({
    ...viewerSnapshot(props),
    msaFormat: 'fasta',
  })
  const stored = getSnapshot(model)
  expect(stored.residues).toEqual({
    encoding: { fill: { field: 'letter', scale: { scheme: 'clustal' } } },
  })
  expect(stored.labels).toEqual({ encoding: { color: { field: 'clade' } } })
  expect(stored.rows).toEqual({
    filter: [{ field: 'clade', oneOf: ['a', 'b'] }],
    tree: { order: 'ladderize', root: 'midpoint' },
  })
  expect(model.dataWarnings).toEqual([])
})

test('each part setter lifts legend.labels into scale.names, as the snapshot does', () => {
  const color = {
    field: 'clade',
    scale: { domain: ['a'], range: ['#e41a1c'] },
    legend: { title: 'Clade', labels: ['clade A'] },
  }
  const lifted = {
    field: 'clade',
    scale: { domain: ['a'], range: ['#e41a1c'], names: ['clade A'] },
    legend: { title: 'Clade' },
  }
  const parts = {
    labels: { encoding: { color } },
    branches: { encoding: { color } },
    nodes: { encoding: { color } },
    encoding: { color },
    rows: { color },
  }
  const fromSnapshot = getSnapshot(load(parts))
  const model = load({})
  model.setLabels(parts.labels)
  model.setBranches(parts.branches)
  model.setNodes(parts.nodes)
  model.setEncoding(parts.encoding)
  model.setRows(parts.rows)
  for (const stored of [fromSnapshot, getSnapshot(model)]) {
    expect(stored.labels).toEqual({ encoding: { color: lifted } })
    expect(stored.branches).toEqual({ encoding: { color: lifted } })
    expect(stored.nodes).toEqual({ encoding: { color: lifted } })
    expect(stored.encoding).toEqual({ color: lifted })
    expect(stored.rows).toEqual({ color: lifted })
  }
})

test('a rows, rowTransform or marks of the wrong shape loads with a notice', () => {
  const tree = '(duck:0.1,chicken:0.2);'
  const cases: [Record<string, unknown>, string][] = [
    [
      { rowTransform: { sort: 'a' } },
      'rows.sort is "a", and rows.sort is a list of row names and {field, order} keys, so nothing reads it',
    ],
    [
      { rows: { sort: 'a' } },
      'rows.sort is "a", and rows.sort is a list of row names and {field, order} keys, so nothing reads it',
    ],
    [
      { rows: [{ field: 'clade' }] },
      'rows is [{"field":"clade"}], and rows is an object of filter, sort, color and tree, so nothing reads it',
    ],
  ]
  for (const [snapshot, notice] of cases) {
    const model = load({
      data: { msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE', tree },
      ...snapshot,
    })
    expect(model.rowNames).toEqual(['duck', 'chicken'])
    expect(model.treeOrder).toBe('branchLength')
    expect(model.dataWarnings).toEqual([notice])
  }
  const marks = load({ marks: {} })
  expect(marks.alignmentMarks).toEqual([{ index: 0, position: 'overlap' }])
  expect(marks.markProblems.map(p => p.message)).toEqual([
    'marks is {}, and marks is a list of mark records, so the one mark over every feature draws',
  ])
})

test('treeOrder and treeRoot lift into a written rows member by member', () => {
  const model = load({
    data: {
      msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
      treeMetadata: JSON.stringify({
        duck: { clade: 'a', host: 'wild' },
        chicken: { clade: 'b', host: 'poultry' },
      }),
    },
    rows: {
      filter: [{ field: 'clade', valid: true }],
      tree: { root: 'midpoint' },
    },
    treeOrder: 'ladderize',
    treeRoot: { outgroup: ['duck'] },
  })
  expect(getSnapshot(model).rows).toEqual({
    filter: [{ field: 'clade', valid: true }],
    tree: { order: 'ladderize', root: 'midpoint' },
  })
  expect(model.dataWarnings).toEqual([
    'treeRoot is the 11.x spelling of rows.tree.root, which the viewer reads in its place',
  ])
})

test('lifting a lifted snapshot changes nothing and adds no notice', () => {
  const snapshot = {
    data: { msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE' },
    residueColor: { field: 'residue', scale: { scheme: 'clustal' } },
    encodings: [{ channel: 'tipLabel', field: 'clade' }],
    treeOrder: 'ladderize',
    columnTracks: [
      { id: 'c', name: 'C', kind: 'bar', values: [1], color: 'red' },
    ],
  }
  const once = liftSpellings(snapshot)
  expect(liftSpellings(once)).toEqual(once)
  expect(Object.keys(once ?? {})).not.toContain('residueColor')
  const model = load(snapshot)
  const again = MSAModelF().create(getSnapshot(model))
  expect(again.dataWarnings).toEqual([])
  expect(getSnapshot(again)).toEqual(getSnapshot(model))
})

test('each record setter lifts an 11.x record as the snapshot does', () => {
  const model = load({})
  const panel = {
    mark: 'rect' as const,
    header: 'Clade',
    encoding: { color: { field: 'clade' } },
  }
  model.setRowPanels([panel])
  expect(getSnapshot(model).rowPanels).toEqual([
    { mark: 'rect', name: 'Clade', encoding: { color: { field: 'clade' } } },
  ])
})

test('drawLabels and labelsAlignRight lift into labels, which reset keeps', () => {
  const model = load({
    drawLabels: false,
    labelsAlignRight: true,
    encodings: [{ channel: 'tipLabel', field: 'clade' }],
  })
  expect(getSnapshot(model).labels).toEqual({
    show: false,
    align: 'right',
    encoding: { color: { field: 'clade' } },
  })
  expect([model.labelsShown, model.labelsAlign]).toEqual([false, 'right'])
  model.reset()
  expect(getSnapshot(model).labels).toEqual({ show: false, align: 'right' })
  model.setLabelsShown(true)
  model.setLabelsAlign('left')
  expect(getSnapshot(model).labels).toBeUndefined()
})

test('labelsAlignRight lifts only a side other than the host default', () => {
  expect(getSnapshot(load({ labelsAlignRight: false })).labels).toBeUndefined()
  const rightHost = MSAModelF({ defaults: { labels: { align: 'right' } } })
  const right = (labelsAlignRight: boolean) =>
    rightHost.create(
      jsonSnapshot({ data: { msa: '>a\nACGT' }, labelsAlignRight }),
    )
  expect(getSnapshot(right(true)).labels).toBeUndefined()
  expect(getSnapshot(right(false)).labels).toEqual({ align: 'left' })
  expect(right(false).labelsAlign).toBe('left')
})

test('drawTree and showBranchLen lift into branches from a snapshot or a prop, and reset keeps them', () => {
  const model = MSAModelF().create({
    ...viewerSnapshot({
      msa: '>duck\nMKAANSE\n>chicken\nMKA-NSE',
      ...{ drawTree: false, showBranchLen: false },
    }),
    msaFormat: 'fasta',
  })
  expect(getSnapshot(model).branches).toEqual({ show: false, lengths: false })
  expect([model.branchesShown, model.branchLengths]).toEqual([false, false])
  model.reset()
  expect(getSnapshot(model).branches).toEqual({ show: false, lengths: false })
  model.setBranchesShown(true)
  model.setBranchLengths(true)
  expect(getSnapshot(model).branches).toBeUndefined()
})

test('showTreeOverview and overviewHeight lift into overview, which reset keeps', () => {
  const model = load({ showTreeOverview: true, overviewHeight: 80 })
  expect(getSnapshot(model).overview).toEqual({ show: true, height: 80 })
  expect([model.overviewShown, model.overviewHeight]).toEqual([true, 80])
  model.reset()
  expect(getSnapshot(model).overview).toEqual({ show: true, height: 80 })
  model.setOverviewShown(false)
  expect(getSnapshot(model).overview).toEqual({ height: 80 })
})

test('drawMsaLetters lifts into residues.letters.show beside the host default encoding, and a scheme pick keeps it', () => {
  const model = load({ drawMsaLetters: false })
  expect(getSnapshot(model).residues).toEqual({ letters: { show: false } })
  expect(model.lettersShown).toBe(false)
  model.setResidueScale({ scheme: 'clustal' })
  expect(model.lettersShown).toBe(false)
  model.setResidueScale({ scheme: 'maeditor' })
  model.setLettersShown(true)
  expect(getSnapshot(model).residues).toBeUndefined()

  const dna = dnaHost.create(
    jsonSnapshot({ data: { msa: '>a\nACGT' }, drawMsaLetters: false }),
  )
  expect(getSnapshot(dna).residues).toEqual({ letters: { show: false } })
  expect(dna.resolvedResidues.fill).toMatchObject({
    field: 'letter',
    scheme: 'jbrowse_dna',
  })
  expect(dna.lettersShown).toBe(false)
  dna.setLettersShown(true)
  expect(getSnapshot(dna).residues).toBeUndefined()
})

test('an 11.x setting at the default of the part it lifts into writes nothing', () => {
  const stored: unknown = JSON.parse(
    JSON.stringify(
      getSnapshot(
        load({
          drawLabels: true,
          drawTree: true,
          showBranchLen: true,
          drawNodeBubbles: true,
          drawNodeLabels: false,
          showTreeOverview: false,
          drawMsaLetters: true,
        }),
      ),
    ),
  )
  for (const part of ['labels', 'branches', 'nodes', 'overview', 'residues']) {
    expect(stored).not.toHaveProperty(part)
  }
})
