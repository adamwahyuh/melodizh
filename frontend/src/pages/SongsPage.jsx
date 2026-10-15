import { CheckCircle2, ChevronLeft, ChevronRight, Hand, Music, Music4, Play, RotateCcw, Mic, Timer, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { api } from '../api'
import { CARD_COLORS } from '../fun'
import { TENSES, gameStats, nextSong, stars } from '../lyrics'
import LevelCard from './LevelCard'
import Loading from './Loading'
import Mascot from './Mascot'
import Stars from './Stars'

const PAGE_SIZE = 20

const actionLabel = (s) => (s.correctBlanks >= s.totalBlanks ? <><RotateCcw size={18} /> Main lagi</> : s.correctBlanks > 0 ? <><Play size={18} /> Lanjutkan</> : <><Mic size={18} /> Mulai</>)

export default function SongsPage() {
  const me = useOutletContext()
  const [songs, setSongs] = useState(null)
  const [error, setError] = useState('')
  // category and page live in the URL, so Back from a song returns to the same page
  const [params, setParams] = useSearchParams()
  const category = params.get('kategori') ?? '' // '' = semua kategori
  const tense = params.get('tense') ?? '' // '' = semua tense
  // change some of kategori / tense / page; empty values (and page 1) are left out of the URL
  const goTo = (patch) => {
    const next = { kategori: category, tense, page: 1, ...patch }
    setParams(Object.fromEntries(Object.entries(next).filter(([k, v]) => v && !(k === 'page' && v === 1)).map(([k, v]) => [k, String(v)])))
  }

  useEffect(() => {
    api('/songs').then(setSongs).catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!songs) return <Loading text="Memuat lagu..." />

  const stats = gameStats(songs)
  const next = nextSong(songs)
  const inCategory = (s, c) => s.category.split(',').includes(c) // a song can have several, comma-separated
  const categories = [...new Set(songs.flatMap((s) => s.category.split(',')))].sort()
  const tenses = Object.keys(TENSES).filter((t) => songs.some((s) => s.tenses.includes(t))) // in TENSES order
  const inCategoryShown = category ? songs.filter((s) => inCategory(s, category)) : songs
  const shown = tense ? inCategoryShown.filter((s) => s.tenses.includes(tense)) : inCategoryShown
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pageCount)
  const first = (page - 1) * PAGE_SIZE
  const visible = shown.slice(first, first + PAGE_SIZE)
  const changePage = (p) => {
    goTo({ page: p })
    document.querySelector('.song-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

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
            <button key={c} type="button" role="tab" aria-selected={c === category} className={`filter-chip ${c === category ? 'active' : ''}`} onClick={() => goTo({ kategori: c })}>
              {c || 'Semua'} <b>{c ? songs.filter((s) => inCategory(s, c)).length : songs.length}</b>
            </button>
          ))}
        </div>
      )}
      {tenses.length > 1 && (
        <div className="class-bar" role="tablist" aria-label="Filter tense">
          {['', ...tenses].map((t) => (
            <button key={t} type="button" role="tab" aria-selected={t === tense} className={`filter-chip ${t === tense ? 'active' : ''}`} onClick={() => goTo({ tense: t })}>
              {t && <span className={`tense-dot tense-${t}`} aria-hidden />}{t ? TENSES[t].label : 'Semua tense'} <b>{t ? inCategoryShown.filter((s) => s.tenses.includes(t)).length : inCategoryShown.length}</b>
            </button>
          ))}
        </div>
      )}
      {songs.length === 0 ? (
        <div className="card empty"><Music4 className="empty-icon" />Belum ada lagu. Minta gurumu menambahkan lagu ya!</div>
      ) : shown.length === 0 ? (
        <div className="card empty"><Music4 className="empty-icon" />Belum ada lagu dengan filter ini. <button type="button" className="btn tiny" onClick={() => goTo({ kategori: '', tense: '' })}>Hapus filter</button></div>
      ) : (
        <>
        <div className="song-grid">
          {visible.map((s, i) => {
            const done = s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks
            return (
              <motion.div
                key={s.id}
                className={`song-card c-${CARD_COLORS[(first + i) % CARD_COLORS.length]}`}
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
        {pageCount > 1 && (
          <nav className="pagination" aria-label="Halaman lagu">
            <button type="button" className="filter-chip" disabled={page === 1} onClick={() => changePage(page - 1)} aria-label="Halaman sebelumnya"><ChevronLeft size={18} /></button>
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
              <button key={p} type="button" className={`filter-chip ${p === page ? 'active' : ''}`} aria-current={p === page ? 'page' : undefined} onClick={() => changePage(p)}>{p}</button>
            ))}
            <button type="button" className="filter-chip" disabled={page === pageCount} onClick={() => changePage(page + 1)} aria-label="Halaman berikutnya"><ChevronRight size={18} /></button>
            <span className="small muted">{first + 1}–{first + visible.length} dari {shown.length} lagu</span>
          </nav>
        )}
        </>
      )}
    </>
  )
}
