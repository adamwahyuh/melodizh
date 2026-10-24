import { useCallback, useEffect, useState } from 'react'
import { Crown, GraduationCap, HeartHandshake, LogOut, Megaphone, Mic, Music, Trophy, Users } from 'lucide-react'
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router'
import { api, getToken, logout } from './api'
import { APP_NAME } from './config'
import AnnouncementsPage from './pages/AnnouncementsPage'
import FloatingNotes from './pages/FloatingNotes'
import FriendsPage from './pages/FriendsPage'
import Avatar from './pages/Avatar'
import Loading from './pages/Loading'
import LoginPage from './pages/LoginPage'
import PlayerPage from './pages/PlayerPage'
import ProfilePage from './pages/ProfilePage'
import ProgressPage from './pages/ProgressPage'
import RankingPage from './pages/RankingPage'
import SettingsPage, { ProfileForm } from './pages/SettingsPage'
import SongsPage from './pages/SongsPage'
import StudentsPage from './pages/StudentsPage'
import SyncPage from './pages/SyncPage'
import ThemeSwitch from './pages/ThemeSwitch'

function Layout() {
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const reloadMe = useCallback(() => api('/me').then(setMe), []) // stable, so pages can use it in effect deps

  useEffect(() => {
    api('/me').then(setMe).catch((e) => setError(e.message))
  }, [])

  if (!getToken()) return <Navigate to="/login" replace />
  const ctx = { ...me, reloadMe }

  return (
    <>
      <FloatingNotes />
      <header className="topbar">
        <NavLink to="/" className="logo"><span className="logo-note"><Music size={26} strokeWidth={2.5} /></span> {APP_NAME}</NavLink>
        <nav>
          <NavLink to="/" end><Mic size={18} /> Lagu</NavLink>
          <NavLink to="/progress"><Trophy size={18} /> Progres</NavLink>
          <NavLink to="/ranking"><Crown size={18} /> Peringkat</NavLink>
          {me && !me.isTeacher && (
            <NavLink to="/friends">
              <HeartHandshake size={18} /> Teman
              {me.friendRequests > 0 && <span className="count-badge" aria-label={`${me.friendRequests} permintaan pertemanan baru`}>{me.friendRequests}</span>}
            </NavLink>
          )}
          <NavLink to="/announcements">
            <Megaphone size={18} /> Pengumuman
            {me?.newAnnouncements > 0 && <span className="count-badge" aria-label={`${me.newAnnouncements} pengumuman baru`}>{me.newAnnouncements}</span>}
          </NavLink>
          {me?.isTeacher && <NavLink to="/students"><Users size={18} /> Murid</NavLink>}
        </nav>
        <div className="user">
          <ThemeSwitch />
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
      <main>
        {error ? <p className="error" role="alert">{error}</p>
          : !me ? <Loading />
          // first login: students pick a photo and a mood before any page opens
          : !me.isTeacher && !me.profileSetUp ? <ProfileForm me={ctx} setup />
          : <Outlet context={ctx} />}
      </main>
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
          <Route index element={<SongsPage />} />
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
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
