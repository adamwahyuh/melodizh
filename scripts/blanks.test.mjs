import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addBlanks, estimateAt, pickBlank } from './blanks.mjs'

test('pickBlank finds each tense', () => {
  assert.deepEqual(pickBlank('Jack and Jill went up the hill'), { word: 3, answer: 'went', tense: 'SimplePast', options: ['go', 'goes', 'went', 'going'] })
  assert.equal(pickBlank("I'm dancing in the rain").tense, 'PresentContinuous')
  assert.equal(pickBlank('we were walking home').tense, 'PastContinuous')
  assert.deepEqual(pickBlank("I've forgotten your name").options, ['forget', 'forgot', 'forgotten', 'forgetting'])
  assert.equal(pickBlank("you'll remember me").tense, 'SimpleFuture')
  assert.equal(pickBlank('she knows the way').tense, 'SimplePresent')
  assert.deepEqual(pickBlank('it was a sunny day').options, ['am', 'is', 'was', 'were'])
})

test('pickBlank skips ambiguous words', () => {
  assert.equal(pickBlank("I'm lost without you"), null) // adjective, not past tense
  assert.equal(pickBlank('like a fairy'), null)
  assert.equal(pickBlank('Went'), null) // first word: no context
})

test('estimateAt: position in the line, capped pace', () => {
  const line = { t: 1000, text: 'aaa bbb ccc ddd', blank: { word: 2 } } // "aaa bbb" = 7 of 15 chars
  assert.equal(estimateAt(line, 2500), 1700) // 1500ms span
  assert.equal(estimateAt(line, 60000), 1000 + Math.round((1600 * 7) / 15)) // capped at 4 words * 400ms
  assert.equal(estimateAt({ ...line, blank: { word: 0 } }, 2500), 1000)
})

test('addBlanks: every verb line, choruses once, keeps existing blanks', () => {
  const lines = ['she knows', 'she knows', 'I went home', 'nothing here', 'we sang', 'he runs'].map((text, t) => ({ t, text }))
  lines[2].blank = { word: 1, at: 2500, answer: 'went' }
  const out = addBlanks(lines)
  assert.deepEqual(out.map((l) => l.blank?.answer), ['knows', undefined, 'went', undefined, 'sang', 'runs'])
  assert.equal(out[2].blank.at, 2500)
  const many = Array.from({ length: 21 }, (_, t) => ({ t, text: `I went to place ${t}` }))
  assert.equal(addBlanks(many).filter((l) => l.blank).length, 21) // no cap
})
