// Turns draft songs (title + youtubeId, no lyrics) into playable songs: lyric lines come from the video's
// YouTube captions, blanks are picked automatically (scripts/blanks.mjs), and the result is written to
// backend/Data/songs/<slug>.json. Restart the backend afterwards. Needs yt-dlp.
// Usage: node scripts/fill-draft.mjs backend/Data/drafts/*.json
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { addBlanks, estimateAt } from './blanks.mjs'

const SONGS = join(import.meta.dirname, '..', 'backend', 'Data', 'songs')
const existedSongs = readdirSync(SONGS)

const clean = (s) => s.replace(/\s+/g, ' ').replace(/[♪]/g, '').trim()
const norm = (w) => w.toLowerCase().replace(/’/g, "'").replace(/^[^a-z']+|[^a-z']+$/g, '')

const paths = process.argv.slice(2)
if (!paths.length) throw new Error('usage: node scripts/fill-draft.mjs <draft.json>...')
for (const path of paths) {
  if (path.includes("example.json")) {continue;}
  if (existedSongs.includes(basename(path))) { console.log(`${path} Already existed.. Skipped`); continue;}
  const song = JSON.parse(readFileSync(path, 'utf8'))
  const dir = mkdtempSync(join(tmpdir(), 'melodizh-'))
  try {
    execFileSync('yt-dlp', ['--js-runtimes', 'node', '--skip-download', '--write-subs', '--write-auto-subs', '--quiet', '--no-warnings',
      '--sleep-subtitles', '2',
      // en-<11 char id> = named manual track; plain "en.*" would also pull every machine translation and get rate limited (429)
      '--sub-langs', 'en,en-US,en-GB,en-orig,en-.{11}', '--sub-format', 'json3', '-o', join(dir, 'sub'), '--', song.youtubeId], { stdio: 'inherit' })
  } catch { console.error(`${path}: yt-dlp failed, skipped (run again later)`); continue }
  const files = readdirSync(dir)
  const read = (f) => f ? JSON.parse(readFileSync(join(dir, f), 'utf8')).events ?? [] : null
  // manual captions (en, en-US, en-<id>...) have the correct lyrics; auto-captions (en-orig) are often misheard but carry per-word times
  const manual = read(files.find((f) => f.endsWith('.json3') && f !== 'sub.en-orig.json3'))
  const auto = read(files.find((f) => f === 'sub.en-orig.json3'))
  const events = manual ?? auto
  if (!events) { console.error(`${path}: no English captions, skipped`); continue }

  song.lines = events
    .map((e) => ({ t: e.tStartMs, text: clean((e.segs ?? []).map((s) => s.utf8).join(' ')) }))
    .filter((l) => l.text && !/^[[(].*[\])]$/.test(l.text))
  addBlanks(song.lines)

  const words = (auto ?? []).flatMap((e) => (e.segs ?? []).map((s) => ({ w: norm(s.utf8), ms: e.tStartMs + (s.tOffsetMs ?? 0) })))
  song.lines.forEach((l, i) => {
    if (!l.blank) return
    const end = song.lines[i + 1]?.t ?? Infinity
    // captions sometimes give two lines the same start: a zero-length line can't hold a blank (importer rejects it)
    if (end <= l.t) { delete l.blank; return }
    const hit = words.find((x) => x.w === l.blank.answer && x.ms >= l.t && x.ms < end)
    l.blank = { word: l.blank.word, at: hit?.ms ?? estimateAt(l, song.lines[i + 1]?.t), ...l.blank }
  })

  const out = join(SONGS, basename(path))
  writeFileSync(out, JSON.stringify(song, null, 2) + '\n')
  const blanks = song.lines.filter((l) => l.blank)
  console.log(`${song.title}: ${song.lines.length} lines, ${blanks.length} blanks  -> ${out}`)
}
