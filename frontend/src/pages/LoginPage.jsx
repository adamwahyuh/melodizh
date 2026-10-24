import { ArrowLeft, ArrowRight, GraduationCap, LoaderCircle, Music, Rocket } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { getToken, login } from '../api'
import { APP_NAME } from '../config'
import FloatingNotes from './FloatingNotes'
import Mascot from './Mascot'

// /login for kids, /login/teacher for teachers. Kids can't sign up: their teacher creates the account.
export default function LoginPage({ teacher = false }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const home = teacher ? '/students' : '/'
  if (getToken()) return <Navigate to={home} replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(username, password, teacher)
      navigate(home)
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
        key={teacher ? 'teacher' : 'student'}
        className={`card login-card ${teacher ? 'teacher' : ''}`}
        onSubmit={submit}
        initial={{ opacity: 0, y: 40, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
      >
        {/* last two letters in the accent color, as in the original "Melodi·zh" logo */}
        <h1 className="brand-title">{APP_NAME.slice(0, -2)}<span>{APP_NAME.slice(-2)}</span> <Music className="title-icon" /></h1>
        {teacher ? (
          <p className="login-role"><GraduationCap size={20} /> Halaman Guru</p>
        ) : (
          <Mascot message="Halo! Ayo bernyanyi sambil belajar bahasa Inggris!" />
        )}
        <label>
          Username
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required minLength={3} maxLength={20} autoFocus />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required minLength={4} />
        </label>
        {error && (
          <motion.p className="error" role="alert" key={error} animate={{ x: [0, -10, 10, -6, 6, 0] }} transition={{ duration: 0.4 }}>
            {error}
          </motion.p>
        )}
        <motion.button className="btn primary big" disabled={busy} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }}>
          {busy ? <><LoaderCircle className="spin" size={20} /> Tunggu...</> : <>Masuk <Rocket size={20} /></>}
        </motion.button>
        {teacher ? (
          <p className="muted small"><Link to="/login">Masuk sebagai murid <ArrowRight size={14} /></Link></p>
        ) : (
          <>
            <p className="muted small">Belum punya akun? Minta gurumu membuatkannya ya.</p>
            <p className="muted small"><Link to="/login/teacher">Saya guru <ArrowRight size={14} /></Link></p>
          </>
        )}
      </motion.form>
      <Link to="/" className="back login-home"><ArrowLeft size={18} /> Halaman depan</Link>
    </div>
  )
}
