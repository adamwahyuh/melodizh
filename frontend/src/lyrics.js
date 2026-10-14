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

// The question pops up this long before the blank word is sung.
export const QUESTION_LEAD_MS = 1000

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
export const XP_PER_CORRECT = 10
export const XP_PER_LEVEL = 100

export function levelFor(xp) {
  return { level: Math.floor(xp / XP_PER_LEVEL) + 1, xpInLevel: xp % XP_PER_LEVEL }
}

// songs: /api/songs rows; tenses: /api/me/progress rows (attempt counts, repeats included)
export function gameStats(songs, tenses = []) {
  const solved = songs.reduce((n, s) => n + s.correctBlanks, 0)
  const total = songs.reduce((n, s) => n + s.totalBlanks, 0)
  return {
    solved,
    total,
    xp: solved * XP_PER_CORRECT,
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
