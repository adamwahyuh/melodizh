import { ArrowLeft, CheckCircle2, Flame, HelpCircle, Home, Lightbulb, Medal, Mic, Music, Pause, Play, RotateCcw, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { OPTION_STYLES, burst, celebrate, cheer, comfort } from '../fun'
import { TENSES, blankToAsk, currentLineIndex, formatMs, shuffle, songDone, splitLine, stars } from '../lyrics'
import { playCorrect, playWrong } from '../sounds'
import { YT_STATE, useYouTube } from '../useYouTube'
import Loading from './Loading'
import Mascot from './Mascot'
import MascotArt from './MascotArt'
import Stars from './Stars'

function LyricText({ line, result, asking }) {
  if (!line.blank) return line.text
  const { before, after } = splitLine(line.text, line.blank.wordIndex)
  let slot = <span className={`slot ${asking ? 'asking' : ''}`}>____</span>
  if (result) {
    slot = result.isCorrect
      ? <span className="slot correct">{result.correctAnswer}</span>
      : <span className="slot wrong"><s>{result.given}</s> {result.correctAnswer}</span>
  }
  return <>{before}{slot}{after}</>
}

const clock = (ms) => formatMs(ms).split('.')[0]

// Our own controls: YouTube's are hidden so kids can't turn captions on (they'd show the answer).
function Timeline({ player, timeMs, playing, locked, onSeek }) {
  const duration = player.getDuration() * 1000
  return (
    <div className="timeline">
      <button className="btn tiny" onClick={() => (playing ? player.pauseVideo() : player.playVideo())} disabled={locked} aria-label={playing ? 'Jeda' : 'Putar'}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <input
        type="range" min={0} max={duration} step={100} value={Math.min(timeMs, duration)} disabled={locked} aria-label="Posisi lagu"
        onChange={(e) => onSeek(Number(e.target.value))}
      />
      <span className="small muted">{clock(timeMs)} / {clock(duration)}</span>
    </div>
  )
}

// no YouTube controls, keyboard shortcuts (C toggles captions) or fullscreen; see Timeline
const PLAYER_VARS = { controls: 0, disablekb: 1, fs: 0 }

export default function PlayerPage() {
  const { id } = useParams()
  const [song, setSong] = useState(null)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState(null) // { id, error }: song `id` couldn't be loaded (ApiError)
  const [timeMs, setTimeMs] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [covered, setCovered] = useState(true)
  const [answered, setAnswered] = useState({}) // blankId -> { given, isCorrect, correctAnswer }
  const [feedback, setFeedback] = useState(null)
  const [ended, setEnded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [streak, setStreak] = useState(0)
  const activeLineRef = useRef(null)

  useEffect(() => {
    api(`/songs/${id}`)
      .then((s) => {
        setSong({ ...s, lines: s.lines.map((l) => (l.blank ? { ...l, blank: { ...l.blank, options: shuffle(l.blank.options) } } : l)) })
        setStreak(s.currentStreak) // the streak carries on from earlier songs
      })
      .catch((e) => setLoadError({ id, error: e }))
  }, [id])

  const [videoRef, player] = useYouTube(song?.youtubeId, (state) => {
    setPlaying(state === YT_STATE.PLAYING)
    // thumbnail only before the start and after the end (YouTube's title and recommendations screens); a pause shows the frame
    setCovered(![YT_STATE.PLAYING, YT_STATE.PAUSED, YT_STATE.BUFFERING].includes(state))
    setEnded(state === YT_STATE.ENDED)
  }, PLAYER_VARS)


  // The YouTube iframe has no timeupdate event, so poll (often, so the pause before a blank lands on time).
  useEffect(() => {
    if (!player) return
    const timer = setInterval(() => setTimeMs(player.getCurrentTime() * 1000), 50)
    return () => clearInterval(timer)
  }, [player])

  const asking = song ? blankToAsk(song.lines, timeMs, answered) : null
  const current = song ? currentLineIndex(song.lines, timeMs) : -1

  // All questions answered and no lyrics left: show the summary now, the outro may keep playing.
  // The video ending is the fallback (e.g. questions skipped by seeking to the end).
  const finished = ended || (!!song && songDone(song.lines, timeMs, answered))
  useEffect(() => {
    if (!finished) return
    celebrate()
    // from now on this song gives no points (the server ignores repeats); a 400 means some blanks were never answered
    api(`/songs/${id}/complete`, { method: 'POST' }).then(() => setSong((s) => ({ ...s, completed: true }))).catch(() => {})
  }, [finished, id])
  // Questions often end long before the lyrics (choruses are asked once), so also tell the server as soon as the
  // last question is answered: the song counts as finished even if the kid leaves before the summary shows.
  const allAnswered = !!song && song.lines.every((l) => !l.blank || answered[l.blank.id])
  useEffect(() => {
    if (allAnswered) api(`/songs/${id}/complete`, { method: 'POST' }).catch(() => {})
  }, [allAnswered, id])

  // Hold the video while a question is on screen (also if the kid presses play on the video).
  useEffect(() => {
    if (asking && playing) player?.pauseVideo()
  }, [asking, playing, player, timeMs])

  // The video plays on right after an answer; the feedback stays a moment (longer when wrong, to read the right answer).
  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(null), feedback.isCorrect ? 3000 : 5000)
    return () => clearTimeout(timer)
  }, [feedback])

  useEffect(() => {
    // keep the sung line in the middle of the lyric box (scrolls only the box, never the page)
    const line = activeLineRef.current
    const box = line?.parentElement
    box?.scrollTo({ top: line.offsetTop - box.clientHeight / 2 + line.offsetHeight / 2, behavior: 'smooth' })
  }, [current])

  async function choose(option) {
    if (submitting) return
    setSubmitting(true)
    try {
      const result = await api(`/blanks/${asking.blank.id}/answer`, { body: { answer: option } })
      if (result.isCorrect) {
        playCorrect()
        burst()
        setStreak(result.streak) // the server's count, the same one the points are based on
      } else {
        playWrong()
        setStreak(0)
      }
      const entry = { ...result, given: option, message: result.isCorrect ? cheer() : comfort() }
      setAnswered((a) => ({ ...a, [asking.blank.id]: entry }))
      setFeedback({ line: asking, ...entry })
      player?.playVideo()
    } catch (e) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  function seek(ms) {
    setTimeMs(ms)
    player.seekTo(ms / 1000, true)
  }

  function restart() {
    setAnswered({})
    setFeedback(null)
    setEnded(false)
    setTimeMs(0)
    player?.seekTo(0, true)
    player?.playVideo()
  }

  // tied to the id, so following a suggested song from the error page loads that one
  if (loadError?.id === id) return <SongUnavailable error={loadError.error} />
  if (error) return <p className="error" role="alert">{error} <Link to="/songs">Kembali</Link></p>
  if (!song) return <Loading text="Memuat lagu..." />

  const blanks = song.lines.filter((l) => l.blank)
  const correctCount = Object.values(answered).filter((a) => a.isCorrect).length
  const answeredCount = Object.keys(answered).length
  const pointsEarned = Object.values(answered).reduce((n, a) => n + a.points, 0)

  return (
    <div className="player-page">
      <div className="player-head">
        <Link to="/songs" className="back"><ArrowLeft size={18} /> Daftar lagu</Link>
        <h1>{song.title}<small className="song-artist">{song.artist}</small></h1>
        <AnimatePresence>
          {streak >= 2 && (
            <motion.span key={streak} className="streak" initial={{ scale: 0, rotate: -20 }} animate={{ scale: [1.6, 1], rotate: 0 }} exit={{ scale: 0 }}>
              <Flame size={18} /> {streak}x berturut-turut!
            </motion.span>
          )}
        </AnimatePresence>
        <motion.span key={correctCount} className="score-pill" animate={{ scale: [1.3, 1] }}><CheckCircle2 size={18} /> {correctCount} / {blanks.length}</motion.span>
      </div>
      <div className="song-progress">
        <div className="xp-bar" role="progressbar" aria-label="Soal terjawab" aria-valuenow={answeredCount} aria-valuemin={0} aria-valuemax={blanks.length}>
          <div style={{ width: `${blanks.length ? (answeredCount / blanks.length) * 100 : 0}%` }} />
        </div>
        <span className="small muted">{answeredCount}/{blanks.length} soal</span>
      </div>
      {song.completed && <p className="small muted no-points">Lagu ini sudah tamat. Kamu tetap boleh berlatih, tapi tidak dapat poin lagi.</p>}

      <div className="player-layout">
        <div className="player-main">
          <div className="video-wrap clean" ref={videoRef}>
            {/* blocks clicks into the iframe (YouTube's menus and links); a tap still plays or pauses.
                Before the start and after the end it shows the thumbnail, hiding YouTube's start and end screens (title, share, recommendations). */}
            <div
              className={`video-shield${covered ? ' covered' : ''}`}
              style={covered ? { backgroundImage: `url(https://i.ytimg.com/vi/${song.youtubeId}/hqdefault.jpg)` } : undefined}
              onClick={() => !asking && (playing ? player?.pauseVideo() : player?.playVideo())} aria-hidden />
          </div>
          {player && <Timeline player={player} timeMs={timeMs} playing={playing} locked={!!asking} onSeek={seek} />}

          {!player && <p className="muted">Menyiapkan video...</p>}
          {player && !playing && !asking && !finished && (
            <motion.button
              className="btn primary big start-btn"
              onClick={() => player.playVideo()}
              animate={{ scale: [1, 1.06, 1] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
              whileTap={{ scale: 0.92 }}
            >
              {timeMs < 500 ? <><Mic size={22} /> Mulai Bernyanyi!</> : <><Play size={22} /> Lanjutkan</>}
            </motion.button>
          )}

          <AnimatePresence mode="wait">
            {asking && (
              <motion.section
                key={`q-${asking.id}`}
                className="panel question"
                aria-live="polite"
                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              >
                <div className="question-head">
                  <span className={`chip tense-${asking.blank.tense}`}>{TENSES[asking.blank.tense]?.label}</span>
                  <span className="question-title"><HelpCircle size={20} /> Kata apa yang hilang?</span>
                </div>
                <p className="q-line"><LyricText line={asking} asking /></p>
                <p className="hint"><Lightbulb size={16} /> {TENSES[asking.blank.tense]?.hint}</p>
                <div className="options">
                  {asking.blank.options.map((o, i) => {
                    const style = OPTION_STYLES[i % OPTION_STYLES.length]
                    return (
                      <motion.button
                        key={o}
                        className={`option opt-${style.color}`}
                        disabled={submitting}
                        onClick={() => choose(o)}
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 + i * 0.07, type: 'spring', stiffness: 300, damping: 15 }}
                        whileHover={{ scale: 1.05, rotate: i % 2 ? 1.5 : -1.5 }}
                        whileTap={{ scale: 0.9 }}
                      >
                        <style.Shape className="shape" size={18} fill="currentColor" aria-hidden />
                        {o}
                      </motion.button>
                    )
                  })}
                </div>
              </motion.section>
            )}

            {feedback && !asking && !finished && (
              <motion.section
                key={`f-${feedback.line.id}`}
                className={`panel feedback ${feedback.isCorrect ? 'good' : 'bad'}`}
                aria-live="polite"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={feedback.isCorrect ? { opacity: 1, scale: [0.8, 1.08, 1] } : { opacity: 1, scale: 1, x: [0, -14, 14, -10, 10, 0] }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.45 }}
              >
                <Mascot mood={feedback.isCorrect ? 'happy' : 'sad'} message={feedback.message} />
                {feedback.isCorrect && (
                  feedback.points > 0
                    ? <motion.p className="points-pop" initial={{ scale: 0 }} animate={{ scale: [1.4, 1] }}><Zap size={20} /> +{feedback.points} poin</motion.p>
                    : <p className="small muted">{song.completed ? 'Lagu ini sudah tamat, jadi tidak ada poin lagi.' : 'Soal ini sudah pernah memberi poin.'}</p>
                )}
                <p className="q-line"><LyricText line={feedback.line} result={feedback} /></p>
                {!feedback.isCorrect && (
                  <>
                    <p>Jawaban yang benar: <b className="answer-pop">{feedback.correctAnswer}</b></p>
                    <p className="hint"><Lightbulb size={16} /> {TENSES[feedback.tense]?.label}: {TENSES[feedback.tense]?.hint}</p>
                  </>
                )}
              </motion.section>
            )}

            {finished && (
              <motion.section
                key="summary"
                className="panel summary"
                initial={{ opacity: 0, scale: 0.5, rotate: -5 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 200, damping: 12 }}
              >
                <p className="summary-title">Kamu sudah menyelesaikan lagu ini! <Mic className="title-icon" /></p>
                <Stars count={stars(correctCount, blanks.length)} size="big" animate />
                <p className="summary-score">Benar <b>{correctCount}</b> dari <b>{blanks.length}</b> soal · <Zap size={18} /> <b>+{pointsEarned}</b> poin</p>
                <p>{correctCount === blanks.length ? 'Sempurna! Kamu juara!' : correctCount > 0 ? 'Bagus! Main lagi supaya dapat 3 bintang.' : 'Ayo coba lagi, kamu pasti bisa!'}</p>
                {playing && <p className="small muted">Musiknya masih jalan. Boleh tetap di sini sampai lagunya habis.</p>}
                <div className="row">
                  <motion.button className="btn primary big" onClick={restart} whileTap={{ scale: 0.92 }}><RotateCcw size={20} /> Main lagi</motion.button>
                  <Link className="btn big" to="/"><Home size={20} /> Menu utama</Link>
                  <Link className="btn big" to="/progress"><Medal size={20} /> Lencanaku</Link>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        <ol className="lyrics">
          {song.lines.map((l, i) => (
            <li
              key={l.id}
              ref={i === current ? activeLineRef : null}
              className={i === current ? 'active' : i < current ? 'past' : ''}
            >
              <LyricText line={l} result={l.blank && answered[l.blank.id]} asking={asking?.id === l.id} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

// Shown instead of the player when /songs/:id can't be loaded: a wrong link or a deleted song (404), or a server problem.
function SongUnavailable({ error }) {
  const missing = error.status === 404
  const [others, setOthers] = useState(null)
  useEffect(() => {
    // something else to play right away: songs the kid hasn't finished yet
    if (missing) api('/songs').then((list) => setOthers(list.filter((s) => !s.completed).slice(0, 3))).catch(() => {})
  }, [missing])

  return (
    <motion.section className="card song-missing" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      <MascotArt name="jeruk" className="song-missing-art" />
      <h1>{missing ? 'Lagunya tidak ditemukan' : 'Lagunya belum bisa dimuat'}</h1>
      <p className="muted">
        {missing ? 'Mungkin lagu ini sudah dihapus gurumu, atau alamatnya salah ketik.' : error.message}
      </p>
      <div className="song-missing-actions">
        {missing
          ? <Link to="/songs" className="btn primary"><Music size={18} /> Lihat daftar lagu</Link>
          : <button type="button" className="btn primary" onClick={() => window.location.reload()}><RotateCcw size={18} /> Coba lagi</button>}
        <Link to={missing ? '/' : '/songs'} className="btn">{missing ? <><Home size={18} /> Ke beranda</> : <><Music size={18} /> Daftar lagu</>}</Link>
      </div>
      {others?.length > 0 && (
        <div className="song-missing-others">
          <h2>Atau nyanyikan lagu ini</h2>
          <ul>
            {others.map((s) => (
              <li key={s.id}>
                <Link to={`/songs/${s.id}`}>
                  <img src={`https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" width="96" height="54" />
                  <span><b>{s.title}</b><small className="muted">{s.artist}</small></span>
                  <Play size={18} className="song-missing-play" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </motion.section>
  )
}
