import { CheckCircle2, Hand, Music, Music4, Play, RotateCcw, Mic, Timer, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import { CARD_COLORS } from '../fun'
import { TENSES, gameStats, nextSong, stars } from '../lyrics'
import LevelCard from './LevelCard'
import Loading from './Loading'
import Mascot from './Mascot'
import Stars from './Stars'

const actionLabel = (s) => (s.correctBlanks >= s.totalBlanks ? <><RotateCcw size={18} /> Main lagi</> : s.correctBlanks > 0 ? <><Play size={18} /> Lanjutkan</> : <><Mic size={18} /> Mulai</>)

export default function SongsPage() {
  const me = useOutletContext()
  const [songs, setSongs] = useState(null)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('') // '' = semua kategori

  useEffect(() => {
    api('/songs').then(setSongs).catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!songs) return <Loading text="Memuat lagu..." />

  const stats = gameStats(songs)
  const next = nextSong(songs)
  const inCategory = (s, c) => s.category.split(',').includes(c) // a song can have several, comma-separated
  const categories = [...new Set(songs.flatMap((s) => s.category.split(',')))].sort()
  const shown = category ? songs.filter((s) => inCategory(s, category)) : songs

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Hai, <span className="highlight">{me.fullName}</span>! <Hand className="title-icon wave" /></h1>
          <Mascot message={
            stats.solved === 0 ? 'Pilih lagu, dengarkan, lalu tebak kata yang hilang!'
              : next ? `Kamu sudah benar ${stats.solved} soal. Ayo lanjut!`
                : 'Semua lagu sudah tamat! Kamu juara!'
          } />
          {next && (
            <Link to={`/songs/${next.id}`} className="next-up">
              <img src={`https://i.ytimg.com/vi/${next.youtubeId}/mqdefault.jpg`} alt="" />
              <span>
                <span className="label">{next.correctBlanks > 0 ? 'Lanjutkan belajar' : 'Coba lagu ini'}</span>
                <b>{next.title}</b>
                <span className="label">{next.correctBlanks}/{next.totalBlanks} soal benar</span>
              </span>
              <span className="go" aria-hidden><Play size={22} fill="currentColor" /></span>
            </Link>
          )}
        </div>
        <LevelCard points={stats.points} />
      </section>

      <div className="section-head">
        <h2><Music className="title-icon" /> Semua Lagu</h2>
        <span className="small muted">{stats.songsDone} dari {songs.length} lagu tamat</span>
      </div>
      {categories.length > 1 && (
        <div className="class-bar" role="tablist" aria-label="Filter kategori lagu">
          {['', ...categories].map((c) => (
            <button key={c} type="button" role="tab" aria-selected={c === category} className={`filter-chip ${c === category ? 'active' : ''}`} onClick={() => setCategory(c)}>
              {c || 'Semua'} <b>{c ? songs.filter((s) => inCategory(s, c)).length : songs.length}</b>
            </button>
          ))}
        </div>
      )}
      {songs.length === 0 ? (
        <div className="card empty"><Music4 className="empty-icon" />Belum ada lagu. Minta gurumu menambahkan lagu ya!</div>
      ) : (
        <div className="song-grid">
          {shown.map((s, i) => {
            const done = s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks
            return (
              <motion.div
                key={s.id}
                className={`song-card c-${CARD_COLORS[i % CARD_COLORS.length]}`}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, type: 'spring', stiffness: 220, damping: 20 }}
                whileHover={{ y: -6 }}
              >
                <Link to={`/songs/${s.id}`} className="song-link">
                  <div className="thumb">
                    <img src={`https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" />
                    <span className="play-badge" aria-hidden><Play size={20} fill="currentColor" /></span>
                    {done && <span className="done-badge"><Trophy size={14} /> Tamat!</span>}
                  </div>
                  <h3>{s.title}</h3>
                </Link>
                <div className="chips">
                  {s.tenses.map((t) => <span key={t} className={`chip tense-${t}`}>{TENSES[t]?.label ?? t}</span>)}
                </div>
                <div className="song-score">
                  <Stars count={stars(s.correctBlanks, s.totalBlanks)} />
                  <span className="small">{s.correctBlanks}/{s.totalBlanks} <CheckCircle2 size={16} className="ok" /></span>
                </div>
                <div className="mini-bar" role="progressbar" aria-label={`Progres ${s.title}`} aria-valuenow={s.correctBlanks} aria-valuemin={0} aria-valuemax={s.totalBlanks}>
                  <div style={{ width: `${s.totalBlanks ? (s.correctBlanks / s.totalBlanks) * 100 : 0}%` }} />
                </div>
                <Link to={`/songs/${s.id}`} className={`btn ${done ? '' : 'primary'}`} tabIndex={-1} aria-hidden>{actionLabel(s)}</Link>
                {me.isTeacher && <Link to={`/songs/${s.id}/sync`} className="small teacher-link"><Timer size={16} /> Atur waktu lirik</Link>}
              </motion.div>
            )
          })}
        </div>
      )}
    </>
  )
}
