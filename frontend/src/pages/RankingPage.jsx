import { Crown, Flame, Globe, HeartHandshake, Medal, School, Users, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { classLabel } from '../lyrics'
import { api } from '../api'
import Avatar from './Avatar'
import Loading from './Loading'

const PODIUM = ['gold', 'silver', 'bronze']

// Class and global leaderboards. On the class board students see their own class (the server decides which); teachers pick a class.
// The global board ranks every student; every name links to that student's profile.
export default function RankingPage() {
  const { isTeacher } = useOutletContext()
  const [classes, setClasses] = useState(null)
  const [classId, setClassId] = useState(null)
  const [params] = useSearchParams()
  const [scope, setScope] = useState(params.get('tab') === 'teman' && !isTeacher ? 'friends' : 'class') // 'class' | 'global' | 'friends'
  const [by, setBy] = useState('points') // 'points' | 'streak'
  const [loaded, setLoaded] = useState(null) // { path, data }
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isTeacher) return
    api('/classes')
      .then((c) => { setClasses(c); setClassId(c[0]?.id ?? null) })
      .catch((e) => setError(e.message))
  }, [isTeacher])

  const global = scope === 'global'
  const friends = scope === 'friends'
  const wide = global || friends // not one class: show each student's class, no class picker
  const path = `${global ? '/ranking/global?' : friends ? '/ranking/friends?' : isTeacher ? `/ranking?classId=${classId}&` : '/ranking?'}by=${by}`
  useEffect(() => {
    if (!wide && isTeacher && !classId) return
    api(path).then((data) => setLoaded({ path, data })).catch((e) => setError(e.message))
  }, [path, wide, isTeacher, classId])
  const ranking = loaded?.path === path ? loaded.data : null // a stale board isn't shown while the next one loads

  if (error) return <p className="error" role="alert">{error}</p>
  if (!wide && isTeacher && classes?.length === 0) return <div className="card empty"><School className="empty-icon" />Belum ada kelas. Buat kelas di menu Murid.</div>
  const tabs = (
    <div className="tabs ranking-tabs" role="tablist" aria-label="Jenis peringkat">
      <button type="button" role="tab" aria-selected={scope === 'class'} onClick={() => setScope('class')}><School size={18} /> Kelas</button>
      <button type="button" role="tab" aria-selected={global} onClick={() => setScope('global')}><Globe size={18} /> Global</button>
      {!isTeacher && <button type="button" role="tab" aria-selected={friends} onClick={() => setScope('friends')}><HeartHandshake size={18} /> Teman</button>}
    </div>
  )
  const byStreak = by === 'streak'
  const sortBar = (
    <div className="tabs ranking-tabs" role="tablist" aria-label="Urutkan berdasarkan">
      <button type="button" role="tab" aria-selected={!byStreak} onClick={() => setBy('points')}><Zap size={18} /> Poin</button>
      <button type="button" role="tab" aria-selected={byStreak} onClick={() => setBy('streak')}><Flame size={18} /> Streak</button>
    </div>
  )
  if (!ranking) return <>{tabs}{sortBar}<Loading text="Memuat peringkat..." /></>

  return (
    <>
      {tabs}
      {sortBar}
      <section className="page-head">
        <h1><Crown className="title-icon" /> Peringkat {global ? 'Global' : friends ? 'Teman' : ranking.className && classLabel(ranking.className)}</h1>
        <p className="muted">
          {byStreak
            ? 'Diurutkan dari rekor streak tertinggi: jawaban benar berturut-turut terbanyak, boleh lintas lagu.'
            : 'Diurutkan dari poin terbanyak. Jawaban benar pertama +5 poin, benar berturut-turut naik +5 lagi (10, 15, 20...), juga saat pindah lagu. Salah sekali, mulai lagi dari 5.'}
        </p>
      </section>

      {!wide && isTeacher && (
        <div className="class-bar" role="tablist" aria-label="Pilih kelas">
          {classes.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={c.id === classId} className={`filter-chip ${c.id === classId ? 'active' : ''}`} onClick={() => setClassId(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {!wide && !ranking.className ? (
        <div className="card empty"><School className="empty-icon" />Kamu belum masuk kelas. Minta gurumu memasukkanmu ke kelas, ya!</div>
      ) : friends && ranking.students.length <= 1 ? (
        <div className="card empty"><HeartHandshake className="empty-icon" />Belum punya teman untuk dibandingkan. <Link to="/friends">Cari teman, yuk!</Link></div>
      ) : ranking.students.length === 0 ? (
        <div className="card empty"><Users className="empty-icon" />{global ? 'Belum ada murid.' : 'Belum ada murid di kelas ini.'}</div>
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
              <b className="name">
                <Link to={s.isMe ? '/profile' : `/profile/${s.id}`}>{s.fullName}</Link>
                {s.isMe && <span className="small muted"> (kamu)</span>}
                {wide && <span className="small muted class-name">{s.className ? classLabel(s.className) : 'Tanpa kelas'}</span>}
              </b>
              <span className="points">{byStreak ? <><Flame size={16} /> {s.bestStreak}</> : <><Zap size={16} /> {s.points}</>}</span>
            </motion.li>
          ))}
        </ol>
      )}
    </>
  )
}
