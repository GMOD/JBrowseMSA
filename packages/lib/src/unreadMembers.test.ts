import { expect, test } from 'vitest'

import { markProblems } from './alignmentMarks.ts'
import {
  cladeWarnings,
  columnTrackWarnings,
  partWarnings,
  rowPanelWarnings,
} from './unreadMembers.ts'

test('a member no record reads is named, an 11.x one under its 12.0 spelling', () => {
  expect(
    rowPanelWarnings([
      { mark: 'rect', kind: 'strip', encoding: { color: { field: 'a' } } },
      {
        mark: 'features',
        coordinates: 'sequence',
        encoding: { fill: { value: 'red' } },
      },
      { mark: 'pie' },
    ]),
  ).toEqual([
    'rowPanels[0]: kind is the 11.x spelling of mark, which the viewer reads in its place',
    'rowPanels[1]: encoding.fill is the 11.x spelling of encoding.color, which the viewer reads in its place',
    'rowPanels[2]: mark is "pie", and a row panel is one of rect, features, bar, point, text',
  ])
  expect(
    columnTrackWarnings([{ id: 'a', name: 'A', mark: 'bar', vals: [1] }]),
  ).toEqual([
    'columnTracks[0]: vals is not read here: the viewer reads id, name, mark, values, arcs, features, encoding, position, row, height',
  ])
  expect(
    partWarnings({
      labels: { encoding: { color: { field: 'a' }, colour: {} } },
      rows: { color: { field: 'a', scheme: 'set1' } },
      nodes: { show: false, labels: { shown: true } },
      encoding: { text: { field: 'Name', size: 9 } },
    }),
  ).toEqual([
    'labels.encoding: colour is not read here: the viewer reads color, text',
    'rows.color: scheme is not read here: the viewer reads field, value, name, scale, legend',
    'nodes.labels: shown is not read here: the viewer reads show',
    'encoding.text: size is not read here: the viewer reads field',
  ])
  expect(
    markProblems([{ mark: 'features', kind: 'features', tall: 3 }]).map(p => [
      p.rule,
      p.slot,
    ]),
  ).toEqual([
    ['mark-member', 'kind'],
    ['mark-member', 'tall'],
  ])
})

test("a clade's unread member, unknown mark or op, and 11.x op mark are named", () => {
  expect(
    cladeWarnings([
      { mrca: ['A', 'B'], tips: 2, mark: 'circle' },
      { mrca: ['C', 'D'], tips: 2, op: 'hide', colour: 'red' },
      { mrca: ['C', 'D'], tips: 2, mark: 'focus', op: 'rotate' },
      { mrca: ['C', 'D'], tips: 2, mark: 'band', op: 'collapse' },
    ]),
  ).toEqual([
    'clades[0]: mark is "circle", and a clade\'s mark is one of band, bracket',
    'clades[1]: colour is not read here: the viewer reads mrca, range, tips, mark, op, color, label, labelDirection',
    'clades[1]: op is "hide", and a clade\'s op is one of collapse, focus, rotate',
    'clades[2]: mark "focus" is the 11.x spelling of op, which the viewer reads in its place',
  ])
})
