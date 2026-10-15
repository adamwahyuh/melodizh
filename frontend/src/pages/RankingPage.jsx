import { Crown, Medal, School, Users, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import Avatar from './Avatar'
import Loading from './Loading'

const PODIUM = ['gold', 'silver', 'bronze']

// Class leaderboard. Students see their own class (the server decides which); teachers pick a class.
export default function RankingPage() {
  const { isTeacher } = useOutletContext()
  const [classes, setClasses] = useState(null)
  const [classId, setClassId] = useState(null)
  const [ranking, setRanking] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isTeacher) return
    api('/classes')
      .then((c) => { setClasses(c); setClassId(c[0]?.id ?? null) })
      .catch((e) => setError(e.message))
  }, [isTeacher])

  useEffect(() => {
    if (isTeacher && !classId) return
    api(isTeacher ? `/ranking?classId=${classId}` : '/ranking').then(setRanking).catch((e) => setError(e.message))
  }, [isTeacher, classId])

  if (error) return <p className="error" role="alert">{error}</p>
  if (isTeacher && classes?.length === 0) return <div className="card empty"><School className="empty-icon" />Belum ada kelas. Buat kelas di menu Murid.</div>
  if (!ranking) return <Loading text="Memuat peringkat..." />

  return (
    <>
      <section className="page-head">
        <h1><Crown className="title-icon" /> Peringkat {ranking.className && <>Kelas {ranking.className}</>}</h1>
        <p className="muted">Diurutkan dari poin terbanyak. Jawaban benar pertama +5 poin, benar berturut-turut naik +5 lagi (10, 15, 20...). Salah sekali, mulai lagi dari 5.</p>
      </section>

      {isTeacher && (
        <div className="class-bar" role="tablist" aria-label="Pilih kelas">
          {classes.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={c.id === classId} className={`filter-chip ${c.id === classId ? 'active' : ''}`} onClick={() => setClassId(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {!ranking.className ? (
        <div className="card empty"><School className="empty-icon" />Kamu belum masuk kelas. Minta gurumu memasukkanmu ke kelas, ya!</div>
      ) : ranking.students.length === 0 ? (
        <div className="card empty"><Users className="empty-icon" />Belum ada murid di kelas ini.</div>
      ) : (
        <ol className="card ranking">
          {ranking.students.map((s, i) => (
            <motion.li
              key={s.id}
              className={s.isMe ? 'me' : ''}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i, 10) * 0.05 }}
            >
              <span className={`rank ${PODIUM[s.rank - 1] ?? ''}`}>{s.rank <= 3 ? <Medal size={22} aria-label={`Peringkat ${s.rank}`} /> : s.rank}</span>
              <Avatar user={s} zoom />
              <b className="name"><Link to={s.isMe ? '/profile' : `/profile/${s.id}`}>{s.fullName}</Link>{s.isMe && <span className="small muted"> (kamu)</span>}</b>
              <span className="points"><Zap size={16} /> {s.points}</span>
            </motion.li>
          ))}
        </ol>
      )}
    </>
  )
}
