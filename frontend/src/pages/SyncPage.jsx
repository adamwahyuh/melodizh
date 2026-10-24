import { ArrowLeft, Circle, Ear, Minus, Plus, Save, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { api } from '../api'
import { formatMs } from '../lyrics'
import { useYouTube } from '../useYouTube'
import Loading from './Loading'

// Defined outside SyncPage: the page re-renders every 100ms, which would remount (and drop clicks on) inline components.
function TimeControl({ label, value, onNudge, onListen, canListen }) {
  return (
    <div className="sync-controls">
      <span className="small">{label}</span>
      <code>{formatMs(value)}</code>
      <button className="btn tiny" onClick={() => onNudge(-250)} aria-label={`${label} mundur 0,25 detik`}><Minus size={16} /></button>
      <button className="btn tiny" onClick={() => onNudge(250)} aria-label={`${label} maju 0,25 detik`}><Plus size={16} /></button>
      <button className="btn tiny" onClick={onListen} disabled={!canListen}><Ear size={16} /> Dengar</button>
    </div>
  )
}

// Teacher tool: play the video and tap "Tandai" at each cue: the start of every line, plus the
// moment the blank word (___) is sung on lines that have a question.
export default function SyncPage() {
  const me = useOutletContext()
  const { id } = useParams()
  const [song, setSong] = useState(null)
  const [times, setTimes] = useState([]) // line start per line
  const [wordTimes, setWordTimes] = useState([]) // blank word time per line (null if no blank)
  const [cueIdx, setCueIdx] = useState(null) // null = not recording
  const [nowMs, setNowMs] = useState(0)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    api(`/songs/${id}`)
      .then((s) => {
        setSong(s)
        setTimes(s.lines.map((l) => l.startTimeMs))
        setWordTimes(s.lines.map((l) => l.blank?.timeMs ?? null))
      })
      .catch((e) => setMessage({ error: true, text: e.message }))
  }, [id])

  const [videoRef, player] = useYouTube(song?.youtubeId)

  useEffect(() => {
    if (!player) return
    const timer = setInterval(() => setNowMs(player.getCurrentTime() * 1000), 100)
    return () => clearInterval(timer)
  }, [player])

  const cues = song ? song.lines.flatMap((l, i) => (l.blank ? [{ i, word: false }, { i, word: true }] : [{ i, word: false }])) : []
  const cue = cueIdx !== null ? cues[cueIdx] : null

  function mark() {
    if (!cue) return
    const ms = Math.round(player.getCurrentTime() * 1000)
    const set = cue.word ? setWordTimes : setTimes
    set((t) => t.map((x, j) => (j === cue.i ? ms : x)))
    setCueIdx(cueIdx + 1)
    if (cueIdx + 1 === cues.length) player.pauseVideo()
  }

  useEffect(() => {
    function onKey(e) {
      if (e.code !== 'Space' || !cue) return
      e.preventDefault()
      document.activeElement?.blur() // a focused button would also "click" on space
      mark()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function start() {
    setMessage(null)
    setCueIdx(0)
    player.seekTo(0, true)
    player.playVideo()
  }

  const nudge = (set, i, delta) => set((t) => t.map((x, j) => (j === i ? Math.max(0, x + delta) : x)))

  function listen(ms) {
    player.seekTo(Math.max(0, ms - 1500) / 1000, true)
    player.playVideo()
  }

  async function save() {
    try {
      await api(`/songs/${id}/timings`, { method: 'PUT', body: { timesMs: times, wordTimesMs: wordTimes } })
      setMessage({ text: 'Tersimpan. Waktu lirik sudah diperbarui.' })
      setCueIdx(null)
    } catch (e) {
      setMessage({ error: true, text: e.message })
    }
  }

  if (!me.isTeacher) return <p className="error">Halaman ini khusus guru.</p>
  if (!song) return message ? <p className="error">{message.text}</p> : <Loading />

  return (
    <div className="player-page">
      <div className="player-head">
        <Link to="/songs" className="back"><ArrowLeft size={18} /> Daftar lagu</Link>
        <h1><Timer className="title-icon" /> Atur Waktu: {song.title}</h1>
      </div>
      <p className="muted">
        Klik <b>Mulai rekam</b>, lalu tekan <kbd>Spasi</kbd> (atau tombol <b>Tandai</b>) saat: <b>(1)</b> setiap baris mulai dinyanyikan, dan
        <b> (2)</b> untuk baris yang ada soalnya, tepat saat kata <b>___</b> dinyanyikan. Video berhenti tepat sebelum kata itu.
        Jangan klik videonya saat merekam supaya Spasi tetap berfungsi.
      </p>

      <div className="player-layout">
        <div className="player-main">
          <div className="video-wrap" ref={videoRef} />
          <p className="small muted">Posisi video: {formatMs(nowMs)}</p>
          <div className="row">
            <button className="btn" onClick={start} disabled={!player}><Circle size={16} fill="#f05a5a" color="#f05a5a" /> Mulai rekam dari awal</button>
            <button className="btn primary big" onClick={mark} disabled={!cue}>
              {cue ? (cue.word ? `Tandai kata ___ (baris ${cue.i + 1})` : `Tandai awal baris ${cue.i + 1}`) : 'Tandai'}
            </button>
            <button className="btn primary" onClick={save}><Save size={18} /> Simpan</button>
          </div>
          {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
        </div>

        <ol className="lyrics sync-list">
          {song.lines.map((l, i) => (
            <li key={l.id} className={cue?.i === i ? 'active' : ''}>
              <div>{l.text}</div>
              <TimeControl label="Baris" value={times[i]} onNudge={(d) => nudge(setTimes, i, d)} onListen={() => listen(times[i])} canListen={!!player} />
              {l.blank && (
                <TimeControl label="Kata ___" value={wordTimes[i]} onNudge={(d) => nudge(setWordTimes, i, d)} onListen={() => listen(wordTimes[i])} canListen={!!player} />
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
