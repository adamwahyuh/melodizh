import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BookOpen, Crown, GraduationCap, HeartHandshake, Home, LogOut, Megaphone, Music, Search, Settings, Radio, Trophy, UserRound, Users, Wrench } from 'lucide-react'
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router'
import { api, getToken, logout } from './api'
import AnnouncementsPage from './pages/AnnouncementsPage'
import HomePage from './pages/HomePage'
import LandingPage, { Logo } from './pages/LandingPage'
import { APP_NAME, APP_VERSION } from './config'
import MascotArt from './pages/MascotArt'
import FloatingNotes from './pages/FloatingNotes'
import FriendsPage from './pages/FriendsPage'
import GuidePage from './pages/GuidePage'
import Avatar from './pages/Avatar'
import Loading from './pages/Loading'
import { connectLive } from './live'
import LivePage from './pages/LivePage'
import LoginPage from './pages/LoginPage'
import MaintenancePage from './pages/MaintenancePage'
import PlayerPage from './pages/PlayerPage'
import ProfilePage from './pages/ProfilePage'
import ProgressPage from './pages/ProgressPage'
import RankingPage from './pages/RankingPage'
import SettingsPage, { ProfileForm } from './pages/SettingsPage'
import SongsPage from './pages/SongsPage'
import StudentsPage from './pages/StudentsPage'
import SyncPage from './pages/SyncPage'
import ThemeSwitch from './pages/ThemeSwitch'

// shortcut: the sidebar lists every page; on phones it turns into a sideways-scrolling row (index.css)
function Sidebar({ me }) {
  const links = [
    ['/', Home, 'Beranda'],
    ['/songs', Music, 'Daftar Lagu'],
    ['/progress', Trophy, 'Progres'],
    ['/ranking', Crown, 'Peringkat'],
    !me?.isTeacher && ['/friends', HeartHandshake, 'Teman', me?.friendRequests, 'permintaan pertemanan baru'],
    ['/announcements', Megaphone, 'Pengumuman', me?.newAnnouncements, 'pengumuman baru'],
    me?.isTeacher && ['/students', Users, 'Murid'],
    me?.isTeacher && ['/live', Radio, 'Pantau'],
    me?.isTeacher && ['/maintenance', Wrench, 'Perawatan'],
    ['/profile', UserRound, 'Profil'],
    ['/settings', Settings, 'Pengaturan'],
    ['/panduan', BookOpen, 'Panduan'],
  ].filter(Boolean)
  return (
    <aside className="sidebar">
      <nav aria-label="Menu utama">
        {links.map(([to, Icon, label, count, countLabel]) => (
          <NavLink key={to} to={to} end={to === '/' || to === '/profile'}>
            <Icon size={22} /> {label}
            {count > 0 && <span className="count-badge" aria-label={`${count} ${countLabel}`}>{count}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-mascot">
        <p aria-hidden>Small steps,<br />Big progress!</p>
        <MascotArt name="biru" />
        <small className="sidebar-version">{APP_NAME} {APP_VERSION}</small>
      </div>
    </aside>
  )
}

function SongSearch() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  return (
    <form className="top-search" role="search" onSubmit={(e) => {
      e.preventDefault()
      const q = new FormData(e.currentTarget).get('q').trim()
      navigate(q ? `/songs?q=${encodeURIComponent(q)}` : '/songs')
    }}>
      <Search size={20} aria-hidden />
      <input name="q" type="search" placeholder="Cari judul lagu..." aria-label="Cari lagu" defaultValue={params.get('q') ?? ''} key={params.get('q')} />
    </form>
  )
}

// Students tell the live socket they're online and which song is open in the player (teachers watch at /live).
function useLivePresence(enabled) {
  const { pathname } = useLocation()
  const songId = Number(/^\/songs\/(\d+)$/.exec(pathname)?.[1]) || null
  const live = useRef(null)
  const current = useRef(songId) // re-sent after a reconnect
  useEffect(() => {
    if (!enabled) return
    live.current = connectLive({ onOpen: () => live.current?.send({ songId: current.current }) })
    return () => { live.current.close(); live.current = null }
  }, [enabled])
  useEffect(() => {
    current.current = songId
    live.current?.send({ songId })
  }, [songId])
}

function Layout() {
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const reloadMe = useCallback(() => api('/me').then(setMe), []) // stable, so pages can use it in effect deps
  const loggedIn = !!getToken()
  useLivePresence(loggedIn && me?.isTeacher === false)

  useEffect(() => {
    if (loggedIn) api('/me').then(setMe).catch((e) => setError(e.message))
  }, [loggedIn])

  // guests get the landing page at /, every other page needs a login
  if (!loggedIn) return pathname === '/' ? <LandingPage /> : <Navigate to="/login" replace />
  const ctx = { ...me, reloadMe }

  return (
    <>
      <FloatingNotes />
      <header className="topbar">
        <Logo />
        <SongSearch />
        <div className="user">
          <ThemeSwitch />
          <NavLink to="/announcements" className="bell" aria-label="Pengumuman" title="Pengumuman">
            <Bell size={22} />
            {me?.newAnnouncements > 0 && <span className="count-badge" aria-label={`${me.newAnnouncements} pengumuman baru`}>{me.newAnnouncements}</span>}
          </NavLink>
          {me && (
            <NavLink to="/profile" end className="avatar-chip" title="Profil saya">
              <Avatar user={me} />
              <span>{me.fullName}{me.className && <small className="muted"> · {me.className}</small>}</span>
              {me.isTeacher && <GraduationCap size={18} aria-label="Guru" />}
            </NavLink>
          )}
          <button className="btn tiny ghost" onClick={() => { logout(); navigate(me?.isTeacher ? '/login/teacher' : '/login') }}><LogOut size={16} /> Keluar</button>
        </div>
      </header>
      <div className="app-shell">
        <Sidebar me={me} />
        <main>
          {error ? <p className="error" role="alert">{error}</p>
            : !me ? <Loading />
            // first login: students pick a photo and a mood before any page opens
            : !me.isTeacher && !me.profileSetUp ? <ProfileForm me={ctx} setup />
            : <Outlet context={ctx} />}
        </main>
        <small className="app-version-mobile">{APP_NAME} {APP_VERSION}</small>
      </div>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login/teacher" element={<LoginPage teacher />} />
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="songs" element={<SongsPage />} />
          <Route path="songs/:id" element={<PlayerPage />} />
          <Route path="songs/:id/sync" element={<SyncPage />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="ranking" element={<RankingPage />} />
          <Route path="friends" element={<FriendsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/:id" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="announcements" element={<AnnouncementsPage />} />
          <Route path="maintenance" element={<MaintenancePage />} />
          <Route path="live" element={<LivePage />} />
          <Route path="panduan" element={<GuidePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
