import { ArrowLeft, Building2, Crown, Disc3, Flame, GraduationCap, Hash, Headphones, Medal, Play, School, Settings, Trophy, UserRound, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { CARD_COLORS } from '../fun'
import { ACHIEVEMENTS, TIERS, gameStats, levelFor, songShelves, stars } from '../lyrics'
import Avatar, { MoodBadge } from './Avatar'
import { GENDERS } from '../moods'
import FriendButton from './FriendButton'
import Loading from './Loading'
import Mascot from './Mascot'
import { ACHIEVEMENT_ICONS } from '../achievementIcons'
import Stars from './Stars'

const thumb = (s) => `https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`
const pop = (i) => ({
  initial: { opacity: 0, y: 30, scale: 0.85 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { delay: 0.1 + i * 0.07, type: 'spring', stiffness: 240, damping: 16 },
})

function FinishedCard({ song, i }) {
  return (
    <motion.div {...pop(i)} whileHover={{ y: -6, rotate: i % 2 ? 1.5 : -1.5 }}>
      <Link to={`/songs/${song.id}`} className={`shelf-card c-${CARD_COLORS[i % CARD_COLORS.length]}`}>
        <span className="shelf-thumb">
          <img src={thumb(song)} alt="" loading="lazy" />
          <motion.span className="stamp" initial={{ scale: 3, rotate: -40, opacity: 0 }} animate={{ scale: 1, rotate: -12, opacity: 1 }} transition={{ delay: 0.4 + i * 0.07, type: 'spring', stiffness: 300, damping: 12 }}>
            <Trophy size={14} /> Tamat!
          </motion.span>
        </span>
        <b>{song.title}</b>
        <span className="shelf-meta">
          <Stars count={stars(song.correctBlanks, song.totalBlanks)} />
          <span className="points"><Zap size={14} /> {song.points}</span>
        </span>
      </Link>
    </motion.div>
  )
}

function PlayingCard({ song, i, isMe }) {
  const pct = song.totalBlanks ? (song.answeredBlanks / song.totalBlanks) * 100 : 0
  return (
    <motion.div {...pop(i)} whileHover={{ y: -6 }}>
      <Link to={`/songs/${song.id}`} className={`shelf-card c-${CARD_COLORS[(i + 3) % CARD_COLORS.length]}`}>
        <span className="shelf-thumb">
          <img src={thumb(song)} alt="" loading="lazy" />
          <motion.span className="spin-disc" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 3, ease: 'linear' }} aria-hidden>
            <Disc3 size={22} />
          </motion.span>
        </span>
        <b>{song.title}</b>
        <span className="mini-bar" role="progressbar" aria-label={`Progres ${song.title}`} aria-valuenow={song.answeredBlanks} aria-valuemin={0} aria-valuemax={song.totalBlanks}>
          <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ delay: 0.3 + i * 0.07, duration: 0.8, ease: 'easeOut' }} />
        </span>
        <span className="shelf-meta">
          <span className="small">{song.answeredBlanks}/{song.totalBlanks} soal dijawab</span>
          {isMe && <span className="btn tiny primary"><Play size={14} fill="currentColor" /> Lanjut</span>}
        </span>
      </Link>
    </motion.div>
  )
}

function EarnedBadges({ songs, tenses, bestStreak, isMe }) {
  const earned = ACHIEVEMENTS.filter((a) => a.done(gameStats(songs, tenses, bestStreak))).toSorted((a, b) => b.tier - a.tier) // hardest first
  return (
    <>
      <div className="section-head">
        <h2><Medal className="title-icon" /> {isMe ? 'Lencanaku' : 'Lencana'}</h2>
        <span className="filter-chip active">{earned.length}/{ACHIEVEMENTS.length}</span>
      </div>
      {earned.length === 0 ? (
        <div className="card empty"><Mascot message={isMe ? 'Belum ada lencana. Jawab soal dengan benar untuk dapat lencana pertamamu!' : 'Belum ada lencana.'} /></div>
      ) : (
        <div className="achievements achievements-scroll" tabIndex={0} role="region" aria-label="Daftar lencana, geser ke samping">
          {earned.map((a, i) => {
            const Icon = ACHIEVEMENT_ICONS[a.icon]
            return (
              <motion.div key={a.id} className={`achievement tier-${a.tier}`} {...pop(Math.min(i, 12))}>
                <span className="icon" aria-hidden><Icon size={30} /></span>
                <b>{a.title}</b>
                <p>{a.desc}</p>
                <span className="tier-chip">{TIERS[a.tier]}</span>
              </motion.div>
            )
          })}
        </div>
      )}
    </>
  )
}

function SongShelves({ songs, isMe }) {
  const { finished, playing } = songShelves(songs)
  return (
    <>
      <div className="section-head">
        <h2><Trophy className="title-icon" /> Lagu yang Sudah Tamat</h2>
        <span className="filter-chip active">{finished.length} lagu</span>
      </div>
      {finished.length === 0 ? (
        <div className="card empty"><Mascot message={isMe ? 'Belum ada lagu yang tamat. Nyanyikan satu lagu sampai habis untuk dapat piala!' : 'Belum ada lagu yang tamat.'} /></div>
      ) : (
        <div className="shelf">{finished.map((s, i) => <FinishedCard key={s.id} song={s} i={i} />)}</div>
      )}

      <div className="section-head">
        <h2><Headphones className="title-icon" /> Sedang Dimainkan</h2>
        <span className="filter-chip active">{playing.length} lagu</span>
      </div>
      {playing.length === 0 ? (
        <div className="card empty">{isMe ? <><Mascot message={finished.length ? 'Tidak ada lagu yang tertunda. Hebat! Coba lagu baru, yuk!' : 'Belum ada lagu yang dimainkan. Ayo mulai!'} /> <Link to="/songs">Pilih lagu</Link></> : <Mascot message="Tidak ada lagu yang sedang dimainkan." />}</div>
      ) : (
        <div className="shelf">{playing.map((s, i) => <PlayingCard key={s.id} song={s} i={i} isMe={isMe} />)}</div>
      )}
    </>
  )
}

// Your own profile (/profile), or another student's (/profile/:id); teachers see anyone's. The server checks who may see it.
export default function ProfilePage() {
  const { id = 'me' } = useParams()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState(null) // { id, profile }
  const [error, setError] = useState('')

  const [version, setVersion] = useState(0) // bumped to reload after a friend action
  useEffect(() => {
    api(`/profiles/${id}`).then((profile) => setLoaded({ id, profile })).catch((e) => setError(e.message))
  }, [id, version])
  const p = loaded?.id === id ? loaded.profile : null // stale while moving to another profile

  if (error) return <p className="error" role="alert">{error} <Link to="/ranking">Kembali</Link></p>
  if (!p) return <Loading text="Memuat profil..." />
  const gender = GENDERS.find((g) => g.id === p.gender)

  return (
    <>
      {/* opened from the leaderboard or (teachers) the student list: go back there */}
      {!p.isMe && <button type="button" className="back profile-back" onClick={() => navigate(-1)}><ArrowLeft size={18} /> Kembali</button>}
      <section className="card profile-head">
        <Avatar user={p} className="big" zoom />
        <div>
          <h1>{p.fullName} {gender && <gender.Icon className="title-icon" role="img" aria-label={gender.label}><title>{gender.label}</title></gender.Icon>}</h1>
          <MoodBadge mood={p.mood} />
          <p className="muted"><Hash size={16} /> UID {p.uid}</p>
          {p.username && <p className="muted"><UserRound size={16} /> {p.username}</p>}
          {p.school && <p className="muted"><Building2 size={16} /> {p.school}</p>}
          <p className="muted">
            {p.isTeacher ? <><GraduationCap size={16} /> Guru</> : <><School size={16} /> {p.className ?? 'Belum masuk kelas'}</>}
          </p>
          {/* only between two students (null otherwise) */}
          {p.friendship && <FriendButton userId={p.id} name={p.fullName} friendship={p.friendship} onChange={() => setVersion((v) => v + 1)} />}
        </div>
        {p.isMe && <Link to="/settings" className="settings-link" title="Edit profil & pengaturan" aria-label="Edit profil dan pengaturan"><Settings size={26} /></Link>}
      </section>

      {!p.isTeacher && (
        <>
          <div className="stat-tiles">
            <div className="stat c-peach"><b>{p.points}</b><span><Zap size={16} /> Poin</span></div>
            <div className="stat c-lavender"><b>{levelFor(p.points).level}</b><span>Level</span></div>
            <div className="stat c-pink"><b>{p.bestStreak}</b><span><Flame size={16} /> Rekor streak</span></div>
            <div className="stat c-mint">
              <b>{p.rank ? <>#{p.rank}<small className="small muted">/{p.classSize}</small></> : '-'}</b>
              <span><Crown size={16} /> Peringkat kelas</span>
            </div>
          </div>
          <EarnedBadges songs={p.songs} tenses={p.tenses} bestStreak={p.bestStreak} isMe={p.isMe} />
          <SongShelves songs={p.songs} isMe={p.isMe} />
        </>
      )}
    </>
  )
}
