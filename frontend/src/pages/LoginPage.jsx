import { Circle, Diamond, Eye, EyeOff, Heart, LoaderCircle, Square, Star, Triangle } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { getToken, login } from '../api'
import { GuestLayout } from './LandingPage'
import MascotArt from './MascotArt'

// Password characters show as playful shapes instead of dots, colored like the game's answer buttons.
const PW_SHAPES = [
  [Triangle, '#f0627a'], [Diamond, 'var(--sky)'], [Circle, '#f5a524'],
  [Square, 'var(--success)'], [Star, 'var(--primary)'], [Heart, '#e0457b'],
]

// One shape per typed character. The real <input type=password> stays underneath (screen readers, autofill,
// password managers); only its text is hidden.
// shortcut: no visible caret inside the password, so editing happens at the end; fine for short passwords.
function PasswordShapes({ length, order, focused }) {
  return (
    <span className="pw-shapes" aria-hidden>
      <span className="pw-row">
        {Array.from({ length }, (_, i) => {
          const [Shape, color] = PW_SHAPES[order[i % order.length]]
          return (
            <motion.span key={i} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }}>
              <Shape size={18} fill={color} color={color} />
            </motion.span>
          )
        })}
        {focused && <span className="pw-caret" />}
      </span>
    </span>
  )
}

// Which step the person is at, and what the mascot says there. Teachers get the formal voice.
function mascotStep({ teacher, username, password, busy, error }) {
  const name = username.trim()
  if (busy) return ['busy', teacher ? 'Sebentar, akun Anda sedang diperiksa.' : 'Sebentar ya, lagi dicek...']
  if (error) return ['error', teacher ? 'Username atau password belum cocok. Silakan periksa lagi.' : 'Hmm, belum cocok. Cek lagi huruf-hurufnya ya!']
  if (name.length < 3) return ['name', teacher ? 'Selamat datang, Bapak/Ibu Guru. Silakan isi username Anda.' : 'Halo! Tulis username dari gurumu di garis yang kosong.']
  if (!password) return ['password', teacher ? `Halo, ${name}. Sekarang isi password Anda.` : `Hai, ${name}! Sekarang isi password-mu.`]
  return ['ready', teacher ? 'Siap. Klik Masuk.' : 'Mantap! Klik Masuk, lalu ayo bernyanyi!']
}

// /login for kids, /login/teacher for teachers. Kids can't sign up: their teacher creates the account.
export default function LoginPage({ teacher = false }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordFocused, setPasswordFocused] = useState(false)
  // shuffled once per visit, so shapes don't change while typing
  const [shapeOrder] = useState(() => Array.from({ length: 64 }, () => Math.floor(Math.random() * PW_SHAPES.length)))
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

  // keyed by step, not text: the name inside the line changes on every keystroke
  const [step, line] = mascotStep({ teacher, username, password, busy, error })

  return (
    <GuestLayout>
      <section className="landing-hero login-hero">
        <div className="landing-hero-text">
          <h1>{teacher ? 'Masuk sebagai guru' : 'Ayo masuk, lalu bernyanyi!'}</h1>
          <p>{teacher
            ? 'Siapkan kelas, akun murid, dan lagu dari satu tempat.'
            : 'Isi bagian yang kosong dengan akun dari gurumu, sama seperti saat bermain.'}</p>
          {/* reacts to typing; what it says is also in the form, so screen readers skip it */}
          <div className="login-buddy" aria-hidden>
            <motion.div
              className="login-mascot"
              key={step}
              animate={step === 'error' ? { rotate: [0, -6, 6, -4, 0] } : { y: [0, -14, 0] }}
              transition={{ duration: 0.5 }}
            >
              <MascotArt name={teacher ? 'guru' : 'main'} />
            </motion.div>
            <AnimatePresence mode="wait">
              <motion.p
                key={step}
                className="login-bubble"
                initial={{ opacity: 0, x: -8, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              >
                {line}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        <form className="panel login-form" onSubmit={submit}>
          <nav className="login-roles" aria-label="Masuk sebagai">
            <Link to="/login" aria-current={teacher ? undefined : 'page'}>Murid</Link>
            <Link to="/login/teacher" aria-current={teacher ? 'page' : undefined}>Guru</Link>
          </nav>

          <label className="login-slot">
            <span>{teacher ? 'Username saya' : 'Username-ku'}</span>
            <input value={username} onChange={(e) => { setUsername(e.target.value); setError('') }} autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={20} autoFocus />
          </label>
          <label className="login-slot">
            <span>{teacher ? 'Password saya' : 'Password-ku'}</span>
            <span className="login-password">
              <input
                type={showPassword ? 'text' : 'password'} className={showPassword ? undefined : 'masked'}
                value={password} onChange={(e) => { setPassword(e.target.value); setError('') }}
                onFocus={() => setPasswordFocused(true)} onBlur={() => setPasswordFocused(false)}
                autoComplete="current-password" required minLength={4}
              />
              {!showPassword && <PasswordShapes length={password.length} order={shapeOrder} focused={passwordFocused} />}
              <button type="button" className="login-eye" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'} aria-pressed={showPassword}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </span>
          </label>

          {error && (
            <motion.p className="error" role="alert" key={error} animate={{ x: [0, -10, 10, -6, 6, 0] }} transition={{ duration: 0.4 }}>
              {error}
            </motion.p>
          )}

          <button className="btn primary big" disabled={busy}>
            {busy ? <><LoaderCircle className="spin" size={20} /> Tunggu...</> : 'Masuk'}
          </button>
          <p className="muted small">{teacher
            ? 'Akun guru dibuat oleh admin sekolah.'
            : 'Belum punya akun? Minta gurumu membuatkannya ya.'}</p>
        </form>
      </section>
    </GuestLayout>
  )
}
