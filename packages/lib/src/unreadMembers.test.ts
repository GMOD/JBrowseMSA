import { expect, test } from 'vitest'

import { markProblems } from './alignmentMarks.ts'
import {
  columnTrackWarnings,
  encodingWarnings,
  rowPanelWarnings,
} from './unreadMembers.ts'

test('a member no record reads is named, an 11.x one under its 12.0 spelling', () => {
  expect(
    rowPanelWarnings([
      { mark: 'strip', kind: 'strip', encoding: { fill: { field: 'a' } } },
      { mark: 'features', x: 'residue', encoding: { color: { value: 'red' } } },
      { mark: 'pie' },
    ]),
  ).toEqual([
    'rowPanels[0]: kind is the 11.x spelling of mark, and the viewer reads only mark',
    'rowPanels[1]: encoding.color is not read here: the viewer reads encoding.fill, encoding.text',
    'rowPanels[2]: mark is "pie", and a row panel is one of strip, features, bar, point, text',
  ])
  expect(
    columnTrackWarnings([{ id: 'a', name: 'A', mark: 'bar', valeus: [1] }]),
  ).toEqual([
    'columnTracks[0]: valeus is not read here: the viewer reads id, name, mark, values, data, arcs, features, color, encoding, position, row, height',
  ])
  expect(
    encodingWarnings([{ channel: 'rowTint', field: 'a', scheme: 'set1' }]),
  ).toEqual([
    'encodings[0]: scheme is not read here: the viewer reads channel, field, value, scale, legend',
  ])
  expect(
    markProblems([{ mark: 'features', kind: 'features', heigth: 3 }]).map(p => [
      p.rule,
      p.slot,
    ]),
  ).toEqual([
    ['mark-member', 'kind'],
    ['mark-member', 'heigth'],
  ])
})
