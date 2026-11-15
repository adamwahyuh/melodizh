import { BarChart3, ChevronRight, Crown, Flame, HeartHandshake, Lightbulb, Megaphone, Music, Play, Sparkles, Star, UserRound, Users, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import { TENSES, POINTS_PER_LEVEL, levelFor, nextSong, triviaOfDay, classLabel } from '../lyrics'
import Avatar, { MoodBadge } from './Avatar'
import Loading from './Loading'
import MascotArt from './MascotArt'

const thumb = (s) => `https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`
const status = (s) => (s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks ? ['done', 'Selesai'] : s.answeredBlanks > 0 ? ['playing', 'Dalam progres'] : ['new', 'Belum dimulai'])

function Panel({ icon: Icon, title, more, children, className = '' }) {
  return (
    <section className={`card panel-card ${className}`}>
      <header>
        <h2><Icon className="title-icon" /> {title}</h2>
        {more && <Link to={more} className="more small">Lihat semua <ChevronRight size={16} /></Link>}
      </header>
      {children}
    </section>
  )
}

function LevelBar({ points }) {
  const { level, pointsInLevel } = levelFor(points)
  return (
    <div className="level-strip">
      <span><b>Level {String(level).padStart(2, '0')}</b><span className="small">{pointsInLevel} / {POINTS_PER_LEVEL}</span></span>
      <div className="xp-bar" role="progressbar" aria-label={`Poin menuju level ${level + 1}`} aria-valuenow={pointsInLevel} aria-valuemin={0} aria-valuemax={POINTS_PER_LEVEL}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${(pointsInLevel / POINTS_PER_LEVEL) * 100}%` }} transition={{ delay: 0.2, duration: 0.8, ease: 'easeOut' }} />
      </div>
    </div>
  )
}

export default function HomePage() {
  const me = useOutletContext()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/songs'), api('/me/progress'), api('/announcements?peek=true'), me.isTeacher ? null : api('/friends')])
      .then(([songs, tenses, announcements, friends]) => setData({ songs, tenses, announcements, friends }))
      .catch((e) => setError(e.message))
  }, [me.isTeacher])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!data) return <Loading text="Menyiapkan beranda..." />

  const { songs, tenses, announcements, friends } = data
  const next = nextSong(songs)
  const suggestion = songs.find((s) => s.answeredBlanks === 0 && s.id !== next?.id)
  const latest = songs.toSorted((a, b) => b.id - a.id).slice(0, 4)
  const news = announcements[0]

  return (
    <div className="dashboard">
      <div className="dash-main">
        <section className="card dash-hero">
          <div className="dash-hero-text">
            <h1><Star className="title-icon sun" fill="currentColor" /> Halo, {me.fullName.split(' ')[0]}!</h1>
            <p>Semangat terus belajar bahasa Inggris lewat lagu! <Music size={18} /></p>
            <div className="dash-stats">
              <span className="dash-stat"><Star size={26} className="c-star" fill="currentColor" /><b>{me.points.toLocaleString('id-ID')}</b><small>Poin</small></span>
              <span className="dash-stat"><Flame size={26} className="c-flame" fill="currentColor" /><b>{me.currentStreak}</b><small>Streak</small></span>
              <span className="dash-stat wide"><LevelBar points={me.points} /></span>
            </div>
          </div>
          <MascotArt name="main" className="dash-hero-art" />
          {next && (
            <Link to={`/songs/${next.id}`} className="dash-next">
              <small>Lagu berikutnya</small>
              <span><img src={thumb(next)} alt="" /><span><b>{next.title}</b><small>{next.artist}</small></span></span>
              <span className="go" aria-hidden><ChevronRight size={18} /></span>
            </Link>
          )}
        </section>

        <Panel icon={Music} title="Lagu Terbaru" more="/songs">
          {latest.length === 0 ? <p className="muted">Belum ada lagu. Minta gurumu menambahkan lagu ya!</p> : (
            <div className="latest-songs">
              {latest.map((s) => {
                const [key, label] = status(s)
                const pct = s.totalBlanks ? Math.round((s.correctBlanks / s.totalBlanks) * 100) : 0
                return (
                  <Link key={s.id} to={`/songs/${s.id}`} className="latest-song">
                    <img src={thumb(s)} alt="" loading="lazy" />
                    <b>{s.title}</b>
                    <small className="muted">{s.artist}</small>
                    <span className={`song-status ${key}`}>{label}<small>{pct}%</small></span>
                    <span className="mini-bar"><span style={{ width: `${pct}%` }} /></span>
                  </Link>
                )
              })}
            </div>
          )}
        </Panel>

        <div className="dash-pair">
          <Panel icon={Lightbulb} title="Trivia Hari Ini">
            <div className="trivia">
              <p><b>Tahukah kamu?</b>{triviaOfDay()}</p>
              <MascotArt name="guru" />
            </div>
          </Panel>
          <Panel icon={Sparkles} title="Rekomendasi Berikutnya" more="/songs">
            {suggestion ? (
              <div className="suggestion">
                <img src={thumb(suggestion)} alt="" />
                <div>
                  <b>{suggestion.title}</b>
                  <small className="muted">{suggestion.artist}</small>
                  <div className="chips">{suggestion.tenses.map((t) => <span key={t} className={`chip tense-${t}`}>{TENSES[t]?.label ?? t}</span>)}</div>
                  <Link to={`/songs/${suggestion.id}`} className="btn primary tiny"><Play size={16} fill="currentColor" /> Mulai Belajar</Link>
                </div>
              </div>
            ) : <p className="muted">Semua lagu sudah kamu coba. Hebat!</p>}
          </Panel>
        </div>

        <Panel icon={BarChart3} title="Progres Belajar" more="/progress">
          <div className="tense-tiles">
            {Object.entries(TENSES).map(([key, t]) => {
              const p = tenses.find((x) => x.tense === key) ?? { total: 0, correct: 0 }
              return (
                <div key={key} className="tense-tile">
                  <small>{t.label}</small>
                  <b>{p.correct}/{p.total}</b>
                  <span className="mini-bar"><span className={`tense-${key}`} style={{ width: `${p.total ? (p.correct / p.total) * 100 : 0}%` }} /></span>
                </div>
              )
            })}
            <Link to="/progress" className="tense-tile cheer">
              <small>Terus belajar untuk membuka lencana baru!</small>
              <MascotArt name="dinosaurus" />
            </Link>
          </div>
        </Panel>
      </div>

      <aside className="dash-side">
        <section className="card me-card">
          <div className="me-top">
            <Avatar user={me} className="big" />
            <div>
              <b className="me-name">{me.fullName}</b>
              <MoodBadge mood={me.mood} />
              <small className="muted">{me.className && <>{me.className} · </>}ID {me.uid}</small>
            </div>
          </div>
          <div className="me-stats">
            <span><Star size={24} className="c-star" fill="currentColor" /><b>{me.points.toLocaleString('id-ID')}</b><small>Poin</small></span>
            <span><Flame size={24} className="c-flame" fill="currentColor" /><b>{me.currentStreak}</b><small>Streak</small></span>
          </div>
          <div className="me-level"><LevelBar points={me.points} /></div>
        </section>

        {friends && (
          <Panel icon={Users} title="Teman" more="/friends">
            {friends.friends.length > 0 ? (
              <div className="friend-faces">
                {friends.friends.slice(0, 4).map((f) => <Link key={f.id} to={`/profile/${f.id}`} title={f.fullName}><Avatar user={f} /></Link>)}
                {friends.friends.length > 4 && <span className="avatar more-faces">+{friends.friends.length - 4}</span>}
              </div>
            ) : <p className="muted small">Belum ada teman. Ayo cari temanmu!</p>}
            {friends.incoming.length > 0 && (
              <Link to="/friends" className="row-link">Kamu punya {friends.incoming.length} permintaan pertemanan baru! <ChevronRight size={18} /></Link>
            )}
          </Panel>
        )}

        <Panel icon={Megaphone} title="Pengumuman" more="/announcements">
          {news ? (
            <Link to="/announcements" className="news">
              <Megaphone size={28} className="news-icon" />
              <span>
                <b>{news.title}{news.isNew && <span className="new-badge">Baru</span>}</b>
                <small className="muted">{news.classNames.length ? news.classNames.map(classLabel).join(', ') : 'Semua kelas'}</small>
                <small className="muted">{new Date(news.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}</small>
              </span>
              <ChevronRight size={18} />
            </Link>
          ) : <p className="muted small">Belum ada pengumuman.</p>}
        </Panel>

        <Panel icon={Zap} title="Akses Cepat">
          <nav className="quick" aria-label="Akses cepat">
            <Link to="/ranking" className="c-yellow"><Crown /> Peringkat</Link>
            {me.isTeacher ? <Link to="/students" className="c-purple"><Users /> Murid</Link> : <Link to="/friends" className="c-purple"><HeartHandshake /> Teman</Link>}
            <Link to="/announcements" className="c-pink"><Megaphone /> Pengumuman</Link>
            <Link to="/profile" className="c-blue"><UserRound /> Profil</Link>
          </nav>
        </Panel>
      </aside>
    </div>
  )
}
