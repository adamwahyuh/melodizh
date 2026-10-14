import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import { CARD_COLORS } from '../fun'
import { TENSES, stars } from '../lyrics'
import Mascot from './Mascot'
import Stars from './Stars'

export default function SongsPage() {
  const me = useOutletContext()
  const [songs, setSongs] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/songs').then(setSongs).catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!songs) return <p className="loading">🎵 Memuat lagu...</p>

  const solved = songs.reduce((n, s) => n + s.correctBlanks, 0)
  const total = songs.reduce((n, s) => n + s.totalBlanks, 0)

  return (
    <>
      <section className="hero">
        <div>
          <h1>Hai, <span className="highlight">{me.username}</span>! 👋</h1>
          <p>Mau nyanyi lagu apa hari ini?</p>
        </div>
        <Mascot message={solved === 0 ? 'Pilih satu lagu, dengarkan, lalu tebak kata yang hilang!' : `Kamu sudah benar ${solved} dari ${total} soal. Terus semangat! 🔥`} />
      </section>

      <div className="song-grid">
        {songs.map((s, i) => {
          const done = s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks
          return (
            <motion.div
              key={s.id}
              className={`song-card c-${CARD_COLORS[i % CARD_COLORS.length]}`}
              initial={{ opacity: 0, y: 30, rotate: i % 2 ? 2 : -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ delay: i * 0.08, type: 'spring', stiffness: 200, damping: 18 }}
              whileHover={{ y: -8, rotate: i % 2 ? 1 : -1 }}
            >
              <Link to={`/songs/${s.id}`} className="song-link">
                <div className="thumb">
                  <img src={`https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" />
                  <span className="play-badge" aria-hidden>▶</span>
                  {done && <span className="done-badge">🏆 Tamat!</span>}
                </div>
                <h2>{s.title}</h2>
              </Link>
              <div className="chips">
                {s.tenses.map((t) => <span key={t} className={`chip tense-${t}`}>{TENSES[t]?.label ?? t}</span>)}
              </div>
              <div className="song-score">
                <Stars count={stars(s.correctBlanks, s.totalBlanks)} />
                <span className="small">{s.correctBlanks}/{s.totalBlanks} ✅</span>
              </div>
              <div className="mini-bar"><div style={{ width: `${s.totalBlanks ? (s.correctBlanks / s.totalBlanks) * 100 : 0}%` }} /></div>
              {me.isTeacher && <Link to={`/songs/${s.id}/sync`} className="small teacher-link">⏱ Atur waktu lirik</Link>}
            </motion.div>
          )
        })}
      </div>
    </>
  )
}
