import { Award, BookOpen, Brain, CheckCircle2, Compass, Crown, Headphones, Lock, Medal, Mic, Music, Rocket, Sprout, Target, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { ACHIEVEMENTS, TENSES, gameStats, stars } from '../lyrics'
import LevelCard from './LevelCard'
import Loading from './Loading'
import Mascot from './Mascot'
import Stars from './Stars'

const ICONS = { first: Sprout, ten: Target, star: Mic, tense: Brain, explorer: Compass, half: Rocket, all: Crown }
const badge = (pct) => (pct >= 80 ? ['gold', Trophy] : pct >= 50 ? ['silver', Medal] : ['bronze', Award])

export default function ProgressPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/me/progress'), api('/songs')])
      .then(([tenses, songs]) => setData({ tenses, songs }))
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!data) return <Loading text="Memuat progres..." />

  const stats = gameStats(data.songs, data.tenses)
  const unlocked = ACHIEVEMENTS.filter((a) => a.done(stats)).length

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Progres Belajarku <Trophy className="title-icon" /></h1>
          <Mascot message={stats.solved === stats.total && stats.total > 0 ? 'WOW! Semua soal sudah benar! Kamu juara!' : stats.solved > 0 ? 'Lihat, kamu makin pintar! Ayo kumpulkan semua lencana.' : 'Belum ada latihan. Yuk mulai bernyanyi!'} />
        </div>
        <LevelCard xp={stats.xp} />
      </section>

      <div className="stat-tiles">
        <div className="stat c-lavender"><b>{stats.solved}<small className="small muted">/{stats.total}</small></b><span><CheckCircle2 size={16} /> Soal benar</span></div>
        <div className="stat c-mint"><b>{stats.songsDone}<small className="small muted">/{stats.songCount}</small></b><span><Mic size={16} /> Lagu tamat</span></div>
        <div className="stat c-peach"><b>{unlocked}<small className="small muted">/{ACHIEVEMENTS.length}</small></b><span><Medal size={16} /> Lencana</span></div>
      </div>

      <h2><Medal className="title-icon" /> Lencana</h2>
      <div className="achievements">
        {ACHIEVEMENTS.map((a, i) => {
          const done = a.done(stats)
          const Icon = done ? ICONS[a.id] : Lock
          return (
            <motion.div
              key={a.id}
              className={`achievement ${done ? '' : 'locked'}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05, type: 'spring', stiffness: 260, damping: 18 }}
            >
              <span className="icon" aria-hidden><Icon size={30} /></span>
              <b>{a.title}</b>
              <p>{a.desc}</p>
              <span className="sr-only">{done ? 'Sudah didapat' : 'Belum didapat'}</span>
            </motion.div>
          )
        })}
      </div>

      <h2><BookOpen className="title-icon" /> Per Tense</h2>
      {data.tenses.length === 0 ? (
        <div className="card empty"><Headphones className="empty-icon" />Belum ada latihan. <Link to="/">Ayo mulai bernyanyi!</Link></div>
      ) : (
        <div className="card tense-list">
          {data.tenses.map((t, i) => {
            const pct = Math.round((t.correct / t.total) * 100)
            const [medal, Badge] = badge(pct)
            return (
              <motion.div key={t.tense} className="tense-row" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}>
                <span className={`tense-badge ${medal}`} aria-hidden><Badge size={26} /></span>
                <div>
                  <b>{TENSES[t.tense]?.label ?? t.tense}</b>
                  <div className="small muted">{TENSES[t.tense]?.hint}</div>
                </div>
                <div className="bar" role="progressbar" aria-label={TENSES[t.tense]?.label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <motion.div className={`bar-fill tense-${t.tense}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ delay: 0.3 + i * 0.08, duration: 0.8, ease: 'easeOut' }} />
                </div>
                <span className="small">{t.correct}/{t.total} benar ({pct}%)</span>
              </motion.div>
            )
          })}
        </div>
      )}

      <h2><Music className="title-icon" /> Per Lagu</h2>
      <div className="card">
        <table className="song-table">
          <tbody>
            {data.songs.map((s) => (
              <tr key={s.id}>
                <td><Link to={`/songs/${s.id}`}>{s.title}</Link></td>
                <td><Stars count={stars(s.correctBlanks, s.totalBlanks)} /></td>
                <td className="small muted">{s.correctBlanks}/{s.totalBlanks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
