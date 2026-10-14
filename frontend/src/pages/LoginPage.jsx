import { motion } from 'motion/react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { getToken, login, register } from '../api'
import FloatingNotes from './FloatingNotes'
import Mascot from './Mascot'

export default function LoginPage() {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  if (getToken()) return <Navigate to="/" replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'register') await register(username, password)
      await login(username, password)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <FloatingNotes />
      <motion.form
        className="card login-card"
        onSubmit={submit}
        initial={{ opacity: 0, y: 40, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
      >
        <h1 className="rainbow-title">Melodizh</h1>
        <Mascot message={mode === 'login' ? 'Halo! Ayo bernyanyi sambil belajar bahasa Inggris! 🎤' : 'Yeay, teman baru! Pilih nama yang keren ya ✨'} />
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError('') }}>Masuk</button>
          <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => { setMode('register'); setError('') }}>Daftar Baru</button>
        </div>
        <label>
          Nama pengguna
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required minLength={3} maxLength={20} autoFocus />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={4} />
        </label>
        {error && (
          <motion.p className="error" role="alert" key={error} animate={{ x: [0, -10, 10, -6, 6, 0] }} transition={{ duration: 0.4 }}>
            {error}
          </motion.p>
        )}
        <motion.button className="btn primary big" disabled={busy} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }}>
          {busy ? 'Tunggu...' : mode === 'login' ? 'Masuk 🚀' : 'Daftar & Masuk 🎉'}
        </motion.button>
        {mode === 'login' && (
          <p className="muted small">Belum punya akun? Klik <b>Daftar Baru</b> di atas.</p>
        )}
      </motion.form>
    </div>
  )
}
