import { useEffect, useState } from 'react'
import { GraduationCap, LogOut, Mic, Music, Trophy, Users } from 'lucide-react'
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router'
import { api, getToken, logout } from './api'
import FloatingNotes from './pages/FloatingNotes'
import Loading from './pages/Loading'
import LoginPage from './pages/LoginPage'
import PlayerPage from './pages/PlayerPage'
import ProgressPage from './pages/ProgressPage'
import SongsPage from './pages/SongsPage'
import StudentsPage from './pages/StudentsPage'
import SyncPage from './pages/SyncPage'

function Layout() {
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    api('/me').then(setMe).catch((e) => setError(e.message))
  }, [])

  if (!getToken()) return <Navigate to="/login" replace />

  return (
    <>
      <FloatingNotes />
      <header className="topbar">
        <NavLink to="/" className="logo"><span className="logo-note"><Music size={26} strokeWidth={2.5} /></span> Melodizh</NavLink>
        <nav>
          <NavLink to="/" end><Mic size={18} /> Lagu</NavLink>
          <NavLink to="/progress"><Trophy size={18} /> Progres</NavLink>
          {me?.isTeacher && <NavLink to="/students"><Users size={18} /> Murid</NavLink>}
        </nav>
        <div className="user">
          {me && (
            <span className="avatar-chip">
              <span className="avatar">{me.fullName[0].toUpperCase()}</span>
              <span>{me.fullName}{me.className && <small className="muted"> · {me.className}</small>}</span>
              {me.isTeacher && <GraduationCap size={18} aria-label="Guru" />}
            </span>
          )}
          <button className="btn tiny ghost" onClick={() => { logout(); navigate(me?.isTeacher ? '/login/teacher' : '/login') }}><LogOut size={16} /> Keluar</button>
        </div>
      </header>
      <main>
        {error ? <p className="error" role="alert">{error}</p> : me ? <Outlet context={me} /> : <Loading />}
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
          <Route path="students" element={<StudentsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
