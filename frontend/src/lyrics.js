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
