export const TENSES = {
  SimplePresent: { label: 'Simple Present', hint: 'Kebiasaan & fakta: "I play"' },
  SimplePast: { label: 'Simple Past', hint: 'Sudah terjadi di masa lalu: "I played"' },
  PresentPerfect: { label: 'Present Perfect', hint: 'Sudah pernah / baru selesai: "I have played"' },
  PresentContinuous: { label: 'Present Continuous', hint: 'Sedang terjadi sekarang: "I am playing"' },
  PastContinuous: { label: 'Past Continuous', hint: 'Sedang terjadi di masa lalu: "I was playing"' },
  SimpleFuture: { label: 'Simple Future', hint: 'Akan terjadi: "I will play"' },
}

const PUNCT = /^([,.!?;:"]*)(.*?)([,.!?;:"]*)$/ // same chars the backend trims (SongImporter.WordCore)

// Splits a lyric line around the blank word so the UI can render: before ____ after
export function splitLine(text, wordIndex) {
  const words = text.split(' ').filter(Boolean)
  const [, lead, core, trail] = words[wordIndex].match(PUNCT)
  return {
    before: [...words.slice(0, wordIndex), ''].join(' ') + lead,
    word: core,
    after: trail + ['', ...words.slice(wordIndex + 1)].join(' '),
  }
}

// Index of the line being sung at `ms`, or -1 before the first line.
export function currentLineIndex(lines, ms) {
  let idx = -1
  lines.forEach((l, i) => { if (l.startTimeMs <= ms) idx = i })
  return idx
}

// The song counts as finished once every blank is answered and the last lyric line is over, even though the video
// may still be playing an outro. The last line has no end time, so guess it from its length.
// shortcut: assumes ~500ms per word (at least 2s); fine for kids' songs, a slow last line may finish a bit early.
export function songDone(lines, ms, answered) {
  const last = lines.at(-1)
  if (!last) return false
  const lastEnd = last.startTimeMs + Math.max(2000, last.text.split(' ').length * 500)
  return ms >= lastEnd && lines.every((l) => !l.blank || answered[l.blank.id])
}

// The question pops up just before the blank word is sung ~1-2 sung words early, so it pauses before the word starts (also covers polling + the time YT takes to pause).
export const QUESTION_LEAD_MS = 600

// Earliest blank whose question time has been reached but not answered yet (so skipping ahead can't dodge questions).
export function blankToAsk(lines, ms, answered) {
  return lines.find((l) => l.blank && l.blank.timeMs - QUESTION_LEAD_MS <= ms && !answered[l.blank.id]) ?? null
}

export function stars(correct, total) {
  if (!total || !correct) return 0
  if (correct >= total) return 3
  return correct / total >= 0.6 ? 2 : 1
}

export function shuffle(items) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const formatMs = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`

// ---- gamification: everything is derived from what /api/songs and /api/me/progress already return ----
// Points are decided by the server (BlanksController.Answer); these constants only drive the UI.
export const POINTS_PER_CORRECT = 20
export const POINTS_PER_LEVEL = 200

export function levelFor(points) {
  return { level: Math.floor(points / POINTS_PER_LEVEL) + 1, pointsInLevel: points % POINTS_PER_LEVEL }
}

// songs: /api/songs rows; tenses: /api/me/progress rows (attempt counts, repeats included)
export function gameStats(songs, tenses = []) {
  const solved = songs.reduce((n, s) => n + s.correctBlanks, 0)
  const total = songs.reduce((n, s) => n + s.totalBlanks, 0)
  return {
    solved,
    total,
    points: songs.reduce((n, s) => n + s.points, 0),
    songsDone: songs.filter((s) => s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks).length,
    songsStarted: songs.filter((s) => s.correctBlanks > 0).length,
    songCount: songs.length,
    tensesMastered: tenses.filter((t) => t.total >= 5 && t.correct / t.total >= 0.8).length,
  }
}

export const ACHIEVEMENTS = [
  { id: 'first', title: 'Langkah Pertama', desc: 'Jawab 1 soal dengan benar', done: (s) => s.solved >= 1 },
  { id: 'ten', title: 'Jitu!', desc: '10 soal benar', done: (s) => s.solved >= 10 },
  { id: 'star', title: 'Bintang Panggung', desc: 'Dapat 3 bintang di 1 lagu', done: (s) => s.songsDone >= 1 },
  { id: 'tense', title: 'Ahli Tense', desc: 'Kuasai 1 tense (≥80% benar, min. 5 soal)', done: (s) => s.tensesMastered >= 1 },
  { id: 'explorer', title: 'Penjelajah', desc: 'Benar minimal 1 soal di setiap lagu', done: (s) => s.songCount > 0 && s.songsStarted >= s.songCount },
  { id: 'half', title: 'Setengah Jalan', desc: 'Separuh dari semua soal benar', done: (s) => s.total > 0 && s.solved * 2 >= s.total },
  { id: 'all', title: 'Raja Lagu', desc: 'Semua soal di semua lagu benar', done: (s) => s.total > 0 && s.solved >= s.total },
]

// The song to suggest next: one already started but not finished, else the first untouched one.
export function nextSong(songs) {
  const open = songs.filter((s) => s.correctBlanks < s.totalBlanks)
  return open.find((s) => s.correctBlanks > 0) ?? open[0] ?? null
}

// Profile shelves: songs played to the end, and songs started (any answer, right or wrong) but not finished yet.
export function songShelves(songs) {
  return {
    finished: songs.filter((s) => s.completed),
    playing: songs.filter((s) => !s.completed && s.answeredBlanks > 0),
  }
}
