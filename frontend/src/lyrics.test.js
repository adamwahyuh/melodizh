import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACHIEVEMENTS, TIERS, blankToAsk, currentLineIndex, formatMs, gameStats, levelFor, nextSong, shuffle, songDone, songShelves, splitLine, stars, TRIVIA, triviaOfDay, songFromVideo, youtubeId, categoryFromGenre, classLabel, makePassword } from './lyrics.js'
import { ACHIEVEMENT_ICONS } from './achievementIcons.js'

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

test('blankToAsk asks just before the blank word, earliest unanswered first', () => {
  assert.equal(blankToAsk(lines, 3399, {}), null)
  assert.equal(blankToAsk(lines, 3400, {}).blank.id, 7) // word at 4000 -> ask at 3400
  assert.equal(blankToAsk(lines, 5899, { 7: {} }), null) // word at 6500 -> ask at 5900
  assert.equal(blankToAsk(lines, 5900, { 7: {} }).blank.id, 8)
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

test('levelFor: 200 points per level', () => {
  assert.deepEqual(levelFor(0), { level: 1, pointsInLevel: 0 })
  assert.deepEqual(levelFor(500), { level: 3, pointsInLevel: 100 })
})

test('gameStats + achievements + nextSong come from song/tense progress', () => {
  const songs = [
    { id: 1, totalBlanks: 4, correctBlanks: 4, points: 80, category: 'Pop, Movie', completed: true, firstTryCorrect: 4 },
    { id: 2, totalBlanks: 8, correctBlanks: 2, points: 20, category: 'Pop', firstTryCorrect: 1 }, // one answer came after the song was finished: no points
    { id: 3, totalBlanks: 6, correctBlanks: 0, points: 0, category: 'Lagu Anak', firstTryCorrect: 0 },
  ]
  const s = gameStats(songs, [{ tense: 'SimplePast', total: 5, correct: 4 }, { tense: 'SimplePresent', total: 2, correct: 2 }], 4)
  assert.deepEqual(s, {
    solved: 6, total: 18, points: 100, level: 1, songsDone: 1, songsStarted: 2, songsCompleted: 1, perfectSongs: 1, bestStreak: 4, songCount: 3,
    answers: 7, correctAnswers: 6, tenseCorrect: { SimplePast: 4, SimplePresent: 2 }, mastered: ['SimplePast'], tensesMastered: 1, tensesPracticed: 2,
    categories: { Pop: { done: 1, count: 2 }, Movie: { done: 1, count: 1 }, 'Lagu Anak': { done: 0, count: 1 } },
  })
  assert.deepEqual(ACHIEVEMENTS.filter((a) => a.done(s)).map((a) => a.id), [
    'first', 'solved-5', 'quarter', 'streak-3', 'points-50', 'points-100', 'star', 'played-1', 'perfect-1',
    'know-SimplePresent', 'know-SimplePast', 'tense', 'master-SimplePast', 'cat-Pop', 'cat-Movie', 'cat-all-Movie',
  ])
  assert.equal(nextSong(songs).id, 2) // started but unfinished beats untouched
  assert.equal(nextSong([songs[0], songs[2]]).id, 3)
  assert.equal(nextSong([songs[0]]), null)
  assert.equal(ACHIEVEMENTS.filter((a) => a.done(gameStats([]))).length, 0)
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length) // ids are React keys
  assert.ok(ACHIEVEMENTS.every((a) => ACHIEVEMENT_ICONS[a.icon] && TIERS[a.tier]))
})

test('songShelves: finished vs still playing', () => {
  const songs = [
    { id: 1, completed: true, answeredBlanks: 4 },
    { id: 2, completed: false, answeredBlanks: 1 }, // only wrong answers so far still counts as playing
    { id: 3, completed: false, answeredBlanks: 0 },
  ]
  const { finished, playing } = songShelves(songs)
  assert.deepEqual(finished.map((s) => s.id), [1])
  assert.deepEqual(playing.map((s) => s.id), [2])
})

test('songDone needs every blank answered and the last line sung', () => {
  const song = [
    { startTimeMs: 1000, text: 'Twinkle twinkle little star', blank: { id: 1 } },
    { startTimeMs: 5000, text: 'How I ___ what you are', blank: null }, // 6 words -> over at 8000
  ]
  assert.equal(songDone(song, 7999, { 1: {} }), false) // last line still being sung
  assert.equal(songDone(song, 8000, { 1: {} }), true) // outro may still play: done anyway
  assert.equal(songDone(song, 99999, {}), false) // skipped a question
  assert.equal(songDone([{ startTimeMs: 0, text: 'Hi', blank: null }], 1999, {}), false) // short line: at least 2s
  assert.equal(songDone([], 99999, {}), false)
})

test('triviaOfDay stays the same all day and changes the next day', () => {
  const morning = new Date(2026, 9, 24, 7), night = new Date(2026, 9, 24, 23, 59)
  assert.equal(triviaOfDay(morning), triviaOfDay(night))
  assert.notEqual(triviaOfDay(morning), triviaOfDay(new Date(2026, 9, 25, 7)))
  assert.ok(TRIVIA.includes(triviaOfDay(morning)))
})

test('youtubeId reads links and bare ids', () => {
  assert.equal(youtubeId('https://www.youtube.com/watch?v=nfWlot6h_JM&t=3'), 'nfWlot6h_JM')
  assert.equal(youtubeId('https://youtu.be/nfWlot6h_JM'), 'nfWlot6h_JM')
  assert.equal(youtubeId('nfWlot6h_JM'), 'nfWlot6h_JM')
  assert.equal(youtubeId('https://www.youtube.com/watch?v=nfW'), null)
})

test('songFromVideo guesses title and artist', () => {
  assert.deepEqual(songFromVideo({ title: 'Taylor Swift - Shake It Off', author_name: 'Taylor Swift' }), { artist: 'Taylor Swift', title: 'Shake It Off' })
  assert.deepEqual(songFromVideo({ title: 'Adele – Hello (Official Music Video)', author_name: 'AdeleVEVO' }), { artist: 'Adele', title: 'Hello' })
  assert.deepEqual(songFromVideo({ title: 'Let It Go [Lyrics]', author_name: 'DisneyMusicVEVO' }), { artist: 'DisneyMusic', title: 'Let It Go' })
  assert.deepEqual(songFromVideo({ title: 'Perfect', author_name: 'Ed Sheeran - Topic' }), { artist: 'Ed Sheeran', title: 'Perfect' })
})

test('categoryFromGenre maps iTunes genres to our categories', () => {
  assert.equal(categoryFromGenre("Children's Music"), 'Lagu Anak')
  assert.equal(categoryFromGenre('Musicals'), 'Movie')
  assert.equal(categoryFromGenre('Pop'), 'Pop')
  assert.equal(categoryFromGenre(undefined), '')
})

test('classLabel adds "Kelas" only once', () => {
  assert.equal(classLabel('3A'), 'Kelas 3A')
  assert.equal(classLabel('Kelas 1'), 'Kelas 1')
  assert.equal(classLabel('kelas 2'), 'kelas 2')
  assert.equal(classLabel('Kelasku'), 'Kelas Kelasku')
})

test('makePassword is 8 easy-to-read characters and differs each time', () => {
  const a = makePassword()
  assert.match(a, /^[a-hj-km-np-z2-9]{8}$/)
  assert.notEqual(a, makePassword())
})
