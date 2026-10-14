import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blankToAsk, currentLineIndex, formatMs, shuffle, splitLine, stars } from './lyrics.js'

test('splitLine keeps punctuation outside the blank', () => {
  assert.deepEqual(splitLine('Pussycat, pussycat, where have you been?', 5), { before: 'Pussycat, pussycat, where have you ', word: 'been', after: '?' })
  assert.deepEqual(splitLine('Jack and Jill went up the hill', 3), { before: 'Jack and Jill ', word: 'went', after: ' up the hill' })
  assert.deepEqual(splitLine('Old MacDonald had a farm', 0), { before: '', word: 'Old', after: ' MacDonald had a farm' })
  assert.deepEqual(splitLine('went', 0), { before: '', word: 'went', after: '' })
})

const lines = [
  { startTimeMs: 1000, blank: null },
  { startTimeMs: 3000, blank: { id: 7, timeMs: 4000 } },
  { startTimeMs: 5000, blank: { id: 8, timeMs: 6500 } },
]

test('currentLineIndex', () => {
  assert.equal(currentLineIndex(lines, 0), -1)
  assert.equal(currentLineIndex(lines, 1000), 0)
  assert.equal(currentLineIndex(lines, 4999), 1)
  assert.equal(currentLineIndex(lines, 99999), 2)
})

test('blankToAsk asks 1s before the blank word, earliest unanswered first', () => {
  assert.equal(blankToAsk(lines, 2999, {}), null)
  assert.equal(blankToAsk(lines, 3000, {}).blank.id, 7) // word at 4000 -> ask at 3000
  assert.equal(blankToAsk(lines, 5400, { 7: {} }), null) // word at 6500 -> ask at 5500
  assert.equal(blankToAsk(lines, 5500, { 7: {} }).blank.id, 8)
  assert.equal(blankToAsk(lines, 9000, {}).blank.id, 7) // skipped ahead: still asks the first one
  assert.equal(blankToAsk(lines, 9000, { 7: {} }).blank.id, 8)
  assert.equal(blankToAsk(lines, 9000, { 7: {}, 8: {} }), null)
})

test('stars', () => {
  assert.equal(stars(0, 0), 0)
  assert.equal(stars(0, 3), 0)
  assert.equal(stars(1, 3), 1)
  assert.equal(stars(2, 3), 2)
  assert.equal(stars(3, 3), 3)
})

test('shuffle keeps items', () => {
  assert.deepEqual(shuffle(['a', 'b', 'c', 'd']).sort(), ['a', 'b', 'c', 'd'])
})

test('formatMs', () => {
  assert.equal(formatMs(0), '0:00.0')
  assert.equal(formatMs(65432), '1:05.4')
})
