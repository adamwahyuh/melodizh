import { useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router'
import { api, getToken, logout } from './api'
import FloatingNotes from './pages/FloatingNotes'
import LoginPage from './pages/LoginPage'
import PlayerPage from './pages/PlayerPage'
import ProgressPage from './pages/ProgressPage'
import SongsPage from './pages/SongsPage'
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
        <NavLink to="/" className="logo"><span className="logo-note">🎵</span> Melodizh</NavLink>
        <nav>
          <NavLink to="/" end>🎤 Lagu</NavLink>
          <NavLink to="/progress">🏆 Progres</NavLink>
        </nav>
        <div className="user">
          {me && <span className="avatar-chip"><span className="avatar">{me.username[0].toUpperCase()}</span>{me.username}{me.isTeacher && ' 👩‍🏫'}</span>}
          <button className="btn tiny ghost" onClick={() => { logout(); navigate('/login') }}>Keluar</button>
        </div>
      </header>
      <main>
        {error ? <p className="error" role="alert">{error}</p> : me ? <Outlet context={me} /> : <p className="muted">Memuat...</p>}
      </main>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<Layout />}>
          <Route index element={<SongsPage />} />
          <Route path="songs/:id" element={<PlayerPage />} />
          <Route path="songs/:id/sync" element={<SyncPage />} />
          <Route path="progress" element={<ProgressPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
