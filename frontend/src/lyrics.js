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

// songs: /api/songs rows; tenses: /api/me/progress rows (attempt counts, repeats included); bestStreak: from /api/me or the profile
export function gameStats(songs, tenses = [], bestStreak = 0) {
  const solved = songs.reduce((n, s) => n + s.correctBlanks, 0)
  const total = songs.reduce((n, s) => n + s.totalBlanks, 0)
  const points = songs.reduce((n, s) => n + s.points, 0)
  const mastered = tenses.filter((t) => t.total >= 5 && t.correct / t.total >= 0.8).map((t) => t.tense)
  const isDone = (s) => s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks
  const categories = {} // per category: songs with every blank right / all songs
  for (const s of songs) {
    for (const c of (s.category ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
      categories[c] ??= { done: 0, count: 0 }
      categories[c].count++
      if (isDone(s)) categories[c].done++
    }
  }
  return {
    solved,
    total,
    points,
    level: levelFor(points).level,
    songsDone: songs.filter(isDone).length,
    songsStarted: songs.filter((s) => s.correctBlanks > 0).length,
    songsCompleted: songs.filter((s) => s.completed).length,
    perfectSongs: songs.filter((s) => s.totalBlanks > 0 && s.firstTryCorrect >= s.totalBlanks).length,
    bestStreak,
    songCount: songs.length,
    answers: tenses.reduce((n, t) => n + t.total, 0),
    correctAnswers: tenses.reduce((n, t) => n + t.correct, 0),
    tenseCorrect: Object.fromEntries(tenses.map((t) => [t.tense, t.correct])),
    mastered,
    tensesMastered: mastered.length,
    tensesPracticed: tenses.length,
    categories,
  }
}

// tier: 1 Mudah, 2 Sedang, 3 Sulit, 4 Legenda. icon: a key of ACHIEVEMENT_ICONS (achievementIcons.js).
export const TIERS = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit', 4: 'Legenda' }

// One badge per [threshold, title, tier] step, unlocked when stat(s) >= threshold.
const ladder = (group, icon, key, stat, desc, steps) =>
  steps.map(([n, title, tier]) => ({ id: `${key}-${n}`, group, icon, tier, title, desc: desc(n), done: (s) => stat(s) >= n }))

const accuracy = (pct, min) => (s) => s.answers >= min && s.correctAnswers * 100 >= pct * s.answers
const category = (name) => (s) => s.categories[name] ?? { done: 0, count: 0 }

export const ACHIEVEMENTS = [
  // Soal
  { id: 'first', group: 'Soal', icon: 'sprout', tier: 1, title: 'Langkah Pertama', desc: 'Jawab 1 soal dengan benar', done: (s) => s.solved >= 1 },
  { id: 'ten', group: 'Soal', icon: 'target', tier: 1, title: 'Jitu!', desc: '10 soal benar', done: (s) => s.solved >= 10 },
  ...ladder('Soal', 'target', 'solved', (s) => s.solved, (n) => `${n} soal benar`, [
    [5, 'Mulai Panas', 1], [25, 'Pemburu Kata', 1], [50, 'Penjawab Ulung', 2], [75, 'Telinga Tajam', 2], [100, 'Seratus Sempurna', 2],
    [150, 'Kamus Berjalan', 3], [200, 'Jagoan Grammar', 3], [300, 'Profesor Lirik', 4], [400, 'Ensiklopedia Lagu', 4],
  ]),
  { id: 'quarter', group: 'Soal', icon: 'rocket', tier: 2, title: 'Seperempat Jalan', desc: 'Seperempat dari semua soal benar', done: (s) => s.total > 0 && s.solved * 4 >= s.total },
  { id: 'half', group: 'Soal', icon: 'rocket', tier: 3, title: 'Setengah Jalan', desc: 'Separuh dari semua soal benar', done: (s) => s.total > 0 && s.solved * 2 >= s.total },
  { id: 'three-quarter', group: 'Soal', icon: 'rocket', tier: 3, title: 'Hampir Sampai', desc: 'Tiga perempat dari semua soal benar', done: (s) => s.total > 0 && s.solved * 4 >= s.total * 3 },
  { id: 'all', group: 'Soal', icon: 'crown', tier: 4, title: 'Raja Lagu', desc: 'Semua soal di semua lagu benar', done: (s) => s.total > 0 && s.solved >= s.total },

  // Streak
  ...ladder('Streak', 'flame', 'streak', (s) => s.bestStreak, (n) => `Benar ${n} kali berturut-turut (boleh beda lagu)`, [
    [3, 'Tiga Beruntun', 1], [5, 'Panas!', 1], [7, 'Tujuh Keajaiban', 2], [10, 'Api Membara', 2], [15, 'Tak Terbendung', 3],
    [20, 'Badai Jawaban', 3], [25, 'Combo Master', 3], [30, 'Naga Api', 4], [40, 'Legenda Beruntun', 4], [50, 'Streak Abadi', 4],
  ]),

  // Poin & Level
  ...ladder('Poin & Level', 'gem', 'points', (s) => s.points, (n) => `Kumpulkan ${n.toLocaleString('id-ID')} poin`, [
    [50, 'Celengan Kecil', 1], [100, 'Seratus Poin', 1], [250, 'Kantong Koin', 1], [500, 'Peti Harta', 2], [1000, 'Seribu Poin', 2],
    [2000, 'Kaya Raya', 3], [3000, 'Bintang Emas', 3], [5000, 'Sultan Poin', 3], [7500, 'Gunung Emas', 4], [10000, 'Raja Poin', 4],
  ]),
  ...ladder('Poin & Level', 'level', 'level', (s) => s.level, (n) => `Capai level ${n}`, [
    [2, 'Naik Kelas', 1], [3, 'Penyanyi Pemula', 1], [5, 'Penyanyi Muda', 2], [7, 'Vokalis Kelas', 2], [10, 'Bintang Sekolah', 3],
    [15, 'Idola Kota', 3], [20, 'Superstar', 3], [30, 'Megastar', 4], [50, 'Legenda Musik', 4],
  ]),

  // Lagu
  { id: 'star', group: 'Lagu', icon: 'mic', tier: 1, title: 'Bintang Panggung', desc: 'Dapat 3 bintang di 1 lagu', done: (s) => s.songsDone >= 1 },
  ...ladder('Lagu', 'mic', 'songs-done', (s) => s.songsDone, (n) => `Semua soal benar di ${n} lagu`, [
    [2, 'Duet Juara', 1], [3, 'Trio Bintang', 2], [5, 'Band Sekolah', 2], [7, 'Tujuh Nada', 2], [10, 'Album Pertama', 3],
    [15, 'Penyanyi Tur', 3], [20, 'Konser Akbar', 4], [25, 'Hall of Fame', 4],
  ]),
  ...ladder('Lagu', 'disc', 'played', (s) => s.songsCompleted, (n) => `Mainkan ${n} lagu sampai selesai`, [
    [1, 'Lagu Pertama', 1], [3, 'Tiga Lagu Tuntas', 1], [5, 'Pendengar Setia', 2], [10, 'Playlist Penuh', 3], [20, 'Maraton Musik', 4],
  ]),
  ...ladder('Lagu', 'sparkles', 'perfect', (s) => s.perfectSongs, (n) => `Semua soal di ${n} lagu benar pada percobaan pertama`, [
    [1, 'Tanpa Cela', 2], [3, 'Sempurna x3', 3], [5, 'Si Teliti', 3], [10, 'Mata Elang', 4], [15, 'Perfeksionis', 4],
  ]),
  ...ladder('Lagu', 'compass', 'started', (s) => s.songsStarted, (n) => `Benar minimal 1 soal di ${n} lagu`, [
    [10, 'Petualang', 2], [20, 'Penjelajah Dunia', 3],
  ]),
  { id: 'explorer', group: 'Lagu', icon: 'compass', tier: 4, title: 'Penjelajah', desc: 'Benar minimal 1 soal di setiap lagu', done: (s) => s.songCount > 0 && s.songsStarted >= s.songCount },

  // Tense
  ...Object.entries(TENSES).map(([key, t]) => ({
    id: `know-${key}`, group: 'Tense', icon: 'book', tier: 1, title: `Kenal ${t.label}`, desc: `Jawab benar 1 soal ${t.label}`, done: (s) => (s.tenseCorrect[key] ?? 0) >= 1,
  })),
  { id: 'tense', group: 'Tense', icon: 'brain', tier: 2, title: 'Ahli Tense', desc: 'Kuasai 1 tense (≥80% benar, min. 5 soal)', done: (s) => s.tensesMastered >= 1 },
  ...Object.entries(TENSES).map(([key, t]) => ({
    id: `master-${key}`, group: 'Tense', icon: 'cap', tier: 3, title: `Master ${t.label}`, desc: `Kuasai ${t.label} (≥80% benar, min. 5 soal)`, done: (s) => s.mastered.includes(key),
  })),
  ...ladder('Tense', 'book', 'past', (s) => s.tenseCorrect.SimplePast ?? 0, (n) => `${n} jawaban Simple Past benar`, [
    [50, 'Pengelana Masa Lalu', 2], [100, 'Penjaga Sejarah', 3], [200, 'Mesin Waktu', 4],
  ]),
  ...ladder('Tense', 'book', 'present', (s) => s.tenseCorrect.SimplePresent ?? 0, (n) => `${n} jawaban Simple Present benar`, [
    [50, 'Hidup Masa Kini', 2], [100, 'Raja Hari Ini', 3],
  ]),
  ...ladder('Tense', 'book', 'practiced', (s) => s.tensesPracticed, (n) => `Pernah menjawab soal dari ${n} tense berbeda`, [
    [3, 'Coba-Coba Tense', 1], [6, 'Kolektor Tense', 2],
  ]),
  ...ladder('Tense', 'brain', 'mastered', (s) => s.tensesMastered, (n) => `Kuasai ${n} tense`, [
    [2, 'Dua Tense', 2], [3, 'Tiga Serangkai', 3], [4, 'Empat Penjuru', 4], [6, 'Grandmaster Tense', 4],
  ]),

  // Kategori: one badge for the first finished song, one for all songs of that category
  ...[['Pop', 'Anak Pop', 'Ikon Pop'], ['Lagu Anak', 'Ceria Bernyanyi', 'Juara Lagu Anak'], ['Lagu Klasik', 'Jiwa Klasik', 'Maestro Klasik'], ['Movie', 'Penonton Film', 'Bintang Film']]
    .flatMap(([name, first, all]) => [
      { id: `cat-${name}`, group: 'Kategori', icon: 'music', tier: 1, title: first, desc: `Semua soal benar di 1 lagu ${name}`, done: (s) => category(name)(s).done >= 1 },
      { id: `cat-all-${name}`, group: 'Kategori', icon: 'trophy', tier: 4, title: all, desc: `Semua soal benar di semua lagu ${name}`, done: (s) => category(name)(s).count > 0 && category(name)(s).done >= category(name)(s).count },
    ]),

  // Usaha & Ketepatan
  ...ladder('Usaha & Ketepatan', 'pen', 'answers', (s) => s.answers, (n) => `Jawab ${n} soal (benar atau salah)`, [
    [50, 'Rajin Mencoba', 1], [100, 'Pantang Menyerah', 2], [250, 'Latihan Terus', 2], [500, 'Pekerja Keras', 3], [1000, 'Seribu Usaha', 4],
  ]),
  { id: 'acc-70', group: 'Usaha & Ketepatan', icon: 'crosshair', tier: 1, title: 'Bidikan Bagus', desc: 'Ketepatan ≥70% (min. 20 jawaban)', done: accuracy(70, 20) },
  { id: 'acc-80', group: 'Usaha & Ketepatan', icon: 'crosshair', tier: 2, title: 'Penembak Jitu', desc: 'Ketepatan ≥80% (min. 50 jawaban)', done: accuracy(80, 50) },
  { id: 'acc-90', group: 'Usaha & Ketepatan', icon: 'crosshair', tier: 3, title: 'Hampir Sempurna', desc: 'Ketepatan ≥90% (min. 100 jawaban)', done: accuracy(90, 100) },
  { id: 'acc-95', group: 'Usaha & Ketepatan', icon: 'crosshair', tier: 4, title: 'Akurasi Dewa', desc: 'Ketepatan ≥95% (min. 200 jawaban)', done: accuracy(95, 200) },
]

// ACHIEVEMENTS by group (in order of first appearance), each group easiest first
export function achievementGroups() {
  const groups = Map.groupBy(ACHIEVEMENTS, (a) => a.group)
  return [...groups].map(([name, list]) => ({ name, list: list.toSorted((a, b) => a.tier - b.tier) }))
}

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

// "Trivia Hari Ini" on the dashboard: the same tip all day, a new one tomorrow.
export const TRIVIA = [
  'Kata "have" dalam present tense berubah jadi "has" untuk orang ketiga (he, she, it), lho!',
  'Di Simple Present, kata kerja untuk he, she, it diberi akhiran -s: "She sings".',
  'Kata kerja tak beraturan seperti "go" berubah jadi "went" di Simple Past, bukan "goed".',
  '"Will" dipakai untuk semua subjek di Simple Future: I will, you will, she will.',
  'Present Continuous selalu butuh am, is, atau are sebelum kata kerja -ing: "I am singing".',
  'Past Continuous memakai was atau were: "They were dancing".',
  'Present Perfect memakai have atau has + kata kerja bentuk ketiga: "I have seen".',
  'Kata "yesterday" dan "last night" adalah petunjuk untuk Simple Past.',
  'Kata "now" dan "right now" biasanya petunjuk untuk Present Continuous.',
  'Kata "tomorrow" dan "next week" adalah petunjuk untuk Simple Future.',
]

export const triviaOfDay = (date = new Date()) =>
  TRIVIA[Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000) % TRIVIA.length]

// same rule as the server's SongGenerator.YoutubeId: a bare id or any youtube.com / youtu.be link
export const youtubeId = (input) =>
  /^(?:(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/))?([A-Za-z0-9_-]{11})(?:$|[?&#/])/.exec(input.trim())?.[1] ?? null

// Guess title and artist from YouTube's oEmbed { title, author_name }: "Artist - Title (Official Video)" or the channel name.
export function songFromVideo({ title = '', author_name: channel = '' }) {
  const clean = (s) => s.replace(/\s*[([][^)\]]*(official|video|lyric|audio|visuali[sz]er|mv|hd|4k|remaster)[^)\]]*[)\]]/gi, '').replace(/\s+/g, ' ').trim()
  const parts = title.split(/\s+[-–—|]\s+/)
  if (parts.length >= 2) return { artist: clean(parts[0]), title: clean(parts.slice(1).join(' - ')) }
  return { artist: channel.replace(/\s*-\s*Topic$|VEVO$/i, '').trim(), title: clean(title) }
}

// iTunes primaryGenreName -> the category names the songs already use; other genres are kept as they are
const GENRE_CATEGORY = { "Children's Music": 'Lagu Anak', Classical: 'Lagu Klasik', Soundtrack: 'Movie', Musicals: 'Movie' }
export const categoryFromGenre = (genre = '') => GENRE_CATEGORY[genre] ?? genre

// "3" -> "Kelas 3", but a class already named "Kelas 3" stays as it is
export const classLabel = (name) => (/^kelas\b/i.test(name.trim()) ? name.trim() : `Kelas ${name.trim()}`)

// Student passwords: lowercase letters and digits without look-alikes (0/o, 1/l/i), easy for a kid to type.
// 31^8 ≈ 8.5e11 options, since the login has no lockout.
const PASSWORD_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'
export const makePassword = (length = 8) =>
  Array.from(crypto.getRandomValues(new Uint32Array(length)), (n) => PASSWORD_CHARS[n % PASSWORD_CHARS.length]).join('')
