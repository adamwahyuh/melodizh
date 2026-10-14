import { ArrowLeft, CheckCircle2, Flame, HelpCircle, Lightbulb, Medal, Mic, Music, Play, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { OPTION_STYLES, burst, celebrate, cheer, comfort } from '../fun'
import { TENSES, blankToAsk, currentLineIndex, shuffle, splitLine, stars } from '../lyrics'
import { playCorrect, playWrong } from '../sounds'
import { YT_STATE, useYouTube } from '../useYouTube'
import Loading from './Loading'
import Mascot from './Mascot'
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

export default function PlayerPage() {
  const { id } = useParams()
  const [song, setSong] = useState(null)
  const [error, setError] = useState('')
  const [timeMs, setTimeMs] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [answered, setAnswered] = useState({}) // blankId -> { given, isCorrect, correctAnswer }
  const [feedback, setFeedback] = useState(null)
  const [finished, setFinished] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [streak, setStreak] = useState(0)
  const activeLineRef = useRef(null)

  useEffect(() => {
    api(`/songs/${id}`)
      .then((s) => setSong({
        ...s,
        lines: s.lines.map((l) => (l.blank ? { ...l, blank: { ...l.blank, options: shuffle(l.blank.options) } } : l)),
      }))
      .catch((e) => setError(e.message))
  }, [id])

  const [videoRef, player] = useYouTube(song?.youtubeId, (state) => {
    setPlaying(state === YT_STATE.PLAYING)
    if (state === YT_STATE.ENDED) {
      setFinished(true)
      celebrate()
    }
  })

  // The YouTube iframe has no timeupdate event, so poll.
  useEffect(() => {
    if (!player) return
    const timer = setInterval(() => setTimeMs(player.getCurrentTime() * 1000), 100)
    return () => clearInterval(timer)
  }, [player])

  const asking = song && !feedback ? blankToAsk(song.lines, timeMs, answered) : null
  const current = song ? currentLineIndex(song.lines, timeMs) : -1

  // Hold the video while a question or its feedback is on screen (also if the kid presses play on the video).
  useEffect(() => {
    if ((asking || feedback) && playing) player?.pauseVideo()
  }, [asking, feedback, playing, player, timeMs])

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [current])

  async function choose(option) {
    if (submitting) return
    setSubmitting(true)
    try {
      const result = await api(`/blanks/${asking.blank.id}/answer`, { body: { answer: option } })
      if (result.isCorrect) {
        playCorrect()
        burst()
        setStreak((n) => n + 1)
      } else {
        playWrong()
        setStreak(0)
      }
      const entry = { ...result, given: option, message: result.isCorrect ? cheer() : comfort() }
      setAnswered((a) => ({ ...a, [asking.blank.id]: entry }))
      setFeedback({ line: asking, ...entry })
    } catch (e) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  function next() {
    setFeedback(null)
    player?.playVideo()
  }

  function restart() {
    setAnswered({})
    setFeedback(null)
    setFinished(false)
    setStreak(0)
    setTimeMs(0)
    player?.seekTo(0, true)
    player?.playVideo()
  }

  if (error) return <p className="error" role="alert">{error} <Link to="/">Kembali</Link></p>
  if (!song) return <Loading text="Memuat lagu..." />

  const blanks = song.lines.filter((l) => l.blank)
  const correctCount = Object.values(answered).filter((a) => a.isCorrect).length
  const answeredCount = Object.keys(answered).length

  return (
    <div className="player-page">
      <div className="player-head">
        <Link to="/" className="back"><ArrowLeft size={18} /> Daftar lagu</Link>
        <h1>{song.title}</h1>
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

      <div className="player-layout">
        <div className="player-main">
          <div className="video-wrap" ref={videoRef} />

          {!player && <p className="muted">Menyiapkan video...</p>}
          {player && !playing && !asking && !feedback && !finished && (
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

            {feedback && (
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
                <p className="q-line"><LyricText line={feedback.line} result={feedback} /></p>
                {!feedback.isCorrect && (
                  <>
                    <p>Jawaban yang benar: <b className="answer-pop">{feedback.correctAnswer}</b></p>
                    <p className="hint"><Lightbulb size={16} /> {TENSES[feedback.tense]?.label}: {TENSES[feedback.tense]?.hint}</p>
                  </>
                )}
                <motion.button className="btn primary big" onClick={next} autoFocus whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.92 }}>
                  Lanjut nyanyi <Play size={20} />
                </motion.button>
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
                <p className="summary-title">Lagu selesai! <Mic className="title-icon" /></p>
                <Stars count={stars(correctCount, blanks.length)} size="big" animate />
                <p className="summary-score">Benar <b>{correctCount}</b> dari <b>{blanks.length}</b> soal</p>
                <p>{correctCount === blanks.length ? 'Sempurna! Kamu juara!' : correctCount > 0 ? 'Bagus! Main lagi supaya dapat 3 bintang.' : 'Ayo coba lagi, kamu pasti bisa!'}</p>
                <div className="row">
                  <motion.button className="btn primary big" onClick={restart} whileTap={{ scale: 0.92 }}><RotateCcw size={20} /> Main lagi</motion.button>
                  <Link className="btn big" to="/"><Music size={20} /> Lagu lain</Link>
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
