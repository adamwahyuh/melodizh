import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { TENSES, stars } from '../lyrics'
import Mascot from './Mascot'
import Stars from './Stars'

const badge = (pct) => (pct >= 80 ? '🏆' : pct >= 50 ? '🥈' : '🥉')

export default function ProgressPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/me/progress'), api('/songs')])
      .then(([tenses, songs]) => setData({ tenses, songs }))
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!data) return <p className="muted">Memuat progres...</p>

  const solved = data.songs.reduce((n, s) => n + s.correctBlanks, 0)
  const total = data.songs.reduce((n, s) => n + s.totalBlanks, 0)

  return (
    <>
      <section className="hero">
        <div>
          <h1>Progres Belajarku 🏆</h1>
          <div className="big-counter">
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 10 }}>{solved}</motion.span>
            <small>/ {total} soal sudah benar</small>
          </div>
        </div>
        <Mascot message={solved === total && total > 0 ? 'WOW! Semua soal sudah benar! Kamu juara! 🏆' : solved > 0 ? 'Lihat, kamu makin pintar! Ayo kumpulkan semua piala 🏆' : 'Belum ada latihan. Yuk mulai bernyanyi! 🎤'} />
      </section>

      <h2>Per Tense</h2>
      {data.tenses.length === 0 ? (
        <p className="card">Belum ada latihan. <Link to="/">Ayo mulai bernyanyi! 🎤</Link></p>
      ) : (
        <div className="card tense-list">
          {data.tenses.map((t, i) => {
            const pct = Math.round((t.correct / t.total) * 100)
            return (
              <motion.div key={t.tense} className="tense-row" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}>
                <span className="tense-badge" aria-hidden>{badge(pct)}</span>
                <div>
                  <b>{TENSES[t.tense]?.label ?? t.tense}</b>
                  <div className="small muted">{TENSES[t.tense]?.hint}</div>
                </div>
                <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <motion.div className={`bar-fill tense-${t.tense}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ delay: 0.3 + i * 0.1, duration: 0.9, ease: 'easeOut' }} />
                </div>
                <span className="small">{t.correct}/{t.total} benar ({pct}%)</span>
              </motion.div>
            )
          })}
        </div>
      )}

      <h2>Per Lagu</h2>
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
