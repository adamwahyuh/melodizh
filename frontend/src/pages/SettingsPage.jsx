import { ArrowLeft, Ban, Check, ChevronDown, KeyRound, Music, PartyPopper, Rocket, Save, Settings, Sparkles, Star, UserRound } from 'lucide-react'
import { classLabel } from '../lyrics'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api, avatarUrl } from '../api'
import { celebrate } from '../fun'
import { GENDERS, MOODS } from '../moods'
import Avatar, { MoodBadge } from './Avatar'
import BirthDatePicker from './BirthDatePicker'

// Display name, photo (from backend/Data/avatars) and mood; empty choice = remove.
// setup: the first-login version (App.jsx) where a photo and a mood must be picked, no "none" options.
// Students must also fill the birth date and gender (the server checks it); school and email are optional.
export function ProfileForm({ me, setup = false }) {
  const [form, setForm] = useState({
    fullName: me.fullName, avatar: me.avatar ?? null, mood: me.mood ?? null,
    birthDate: me.birthDate ?? '', gender: me.gender ?? '', school: me.school ?? '', email: me.email ?? '',
  })
  const required = !me.isTeacher
  const [avatars, setAvatars] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    api('/avatars').then(setAvatars).catch((e) => setMessage({ error: true, text: e.message }))
  }, [])

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/me/profile', { method: 'PUT', body: { ...form, birthDate: form.birthDate || null, gender: form.gender || null } })
      await me.reloadMe()
      celebrate()
      setMessage({ text: 'Yeay, profilmu tersimpan!' })
    } catch (err) {
      setMessage({ error: true, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const pick = (k, v) => { setForm({ ...form, [k]: v }); setMessage(null) }
  const tile = { whileHover: { y: -4, rotate: -3 }, whileTap: { scale: 0.9 } }
  return (
    <form className="card profile-editor" onSubmit={submit}>
      <aside className="id-card">
        <span className="id-banner" aria-hidden><Music size={22} /> <Sparkles size={18} /> <Star size={20} /></span>
        {/* key: pops again every time a new photo is picked */}
        <motion.span key={form.avatar ?? 'none'} className="id-photo" initial={{ scale: 0.5, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
          <Avatar user={form} className="huge" />
        </motion.span>
        <b className="id-name">{form.fullName.trim() || 'Namamu'}</b>
        <MoodBadge mood={form.mood} />
        {me.className && <span className="small muted">{classLabel(me.className)}</span>}
      </aside>

      <div className="editor-fields">
        {setup
          ? <h2><PartyPopper className="title-icon" /> Halo, selamat datang! Lengkapi profilmu dulu, ya</h2>
          : <h2><UserRound className="title-icon" /> Edit profil</h2>}
        <label className="name-field"><span>Nama tampilan<span className="req" aria-hidden>*</span></span>
          <input value={form.fullName} onChange={(e) => pick('fullName', e.target.value)} maxLength={60} required placeholder="Tulis namamu" />
        </label>
        <div className="detail-fields">
          <BirthDatePicker value={form.birthDate} onChange={(v) => pick('birthDate', v)} required={required} />
          <label><span>Jenis kelamin{required && <span className="req" aria-hidden>*</span>}</span>
            <select value={form.gender} onChange={(e) => pick('gender', e.target.value)} required={required}>
              <option value="">Pilih...</option>
              {GENDERS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
            </select>
          </label>
          <label>Sekolah
            <input value={form.school} onChange={(e) => pick('school', e.target.value)} maxLength={100} placeholder="Nama sekolahmu" />
          </label>
          <label>Email
            <input type="email" value={form.email} onChange={(e) => pick('email', e.target.value)} maxLength={256} autoComplete="email" placeholder="nama@contoh.com" />
          </label>
        </div>

        <fieldset className="picker">
          <legend>Pilih foto profil</legend>
          {!setup && (
            <motion.button {...tile} type="button" className={`avatar-option ${!form.avatar ? 'active' : ''}`} aria-pressed={!form.avatar} onClick={() => pick('avatar', null)}>
              <span className="avatar-none"><Ban size={30} /></span>
              <span>Tanpa foto</span>
            </motion.button>
          )}
          {avatars.map((a) => {
            const name = a.replace(/\.\w+$/, '').replaceAll('_', ' ')
            return (
              <motion.button {...tile} key={a} type="button" className={`avatar-option ${form.avatar === a ? 'active' : ''}`} aria-pressed={form.avatar === a} onClick={() => pick('avatar', a)}>
                <img src={avatarUrl(a)} alt="" />
                <span>{name}</span>
                {form.avatar === a && <span className="picked" aria-hidden><Check size={16} strokeWidth={3} /></span>}
              </motion.button>
            )
          })}
        </fieldset>

        <fieldset className="picker">
          <legend>Bagaimana perasaanmu hari ini?</legend>
          {!setup && (
            <motion.button {...tile} type="button" className={`mood-option ${!form.mood ? 'active' : ''}`} aria-pressed={!form.mood} onClick={() => pick('mood', null)}>
              <Ban size={28} /> Tidak ada
            </motion.button>
          )}
          {MOODS.map((m) => (
            <motion.button {...tile} key={m.id} type="button" className={`mood-option mood-${m.id} ${form.mood === m.id ? 'active' : ''}`} aria-pressed={form.mood === m.id} onClick={() => pick('mood', m.id)}>
              <m.Icon size={28} /> {m.label}
            </motion.button>
          ))}
        </fieldset>

        <div className="editor-actions">
          {setup
            ? <button className="btn primary big" disabled={busy || !form.avatar || !form.mood || !form.birthDate || !form.gender}><Rocket size={20} /> {busy ? 'Menyimpan...' : 'Ayo mulai!'}</button>
            : <button className="btn primary big" disabled={busy}><Save size={20} /> {busy ? 'Menyimpan...' : 'Simpan profil'}</button>}
          {setup && (!form.avatar || !form.mood || !form.birthDate || !form.gender) && <p className="muted">{!form.birthDate || !form.gender ? 'Isi tanggal lahir dan jenis kelamin dulu.' : !form.avatar ? 'Pilih foto profilmu dulu.' : 'Sekarang pilih mood-mu.'}</p>}
          {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
        </div>
      </div>
    </form>
  )
}

function PasswordForm() {
  const empty = { currentPassword: '', newPassword: '', confirm: '' }
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (form.newPassword !== form.confirm) return setMessage({ error: true, text: 'Password baru dan ulangannya tidak sama.' })
    setBusy(true)
    try {
      await api('/me/password', { body: { currentPassword: form.currentPassword, newPassword: form.newPassword } })
      setForm(empty)
      setMessage({ text: 'Password berhasil diganti. Pakai password baru saat masuk berikutnya.' })
    } catch (err) {
      setMessage({ error: true, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card add-student password-form" onSubmit={submit}>
      <label>Password lama<input type="password" value={form.currentPassword} onChange={set('currentPassword')} required autoComplete="current-password" /></label>
      <label>Password baru<input type="password" value={form.newPassword} onChange={set('newPassword')} minLength={4} required autoComplete="new-password" /></label>
      <label>Ulangi password baru<input type="password" value={form.confirm} onChange={set('confirm')} minLength={4} required autoComplete="new-password" /></label>
      <button className="btn primary" disabled={busy}><KeyRound size={18} /> {busy ? 'Menyimpan...' : 'Simpan password'}</button>
      {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
    </form>
  )
}

export default function SettingsPage() {
  const me = useOutletContext()
  const [showPassword, setShowPassword] = useState(false)
  return (
    <>
      <div className="player-head">
        <Link to="/profile" className="back"><ArrowLeft size={18} /> Profil</Link>
        <h1><Settings className="title-icon" /> Pengaturan</h1>
      </div>
      <ProfileForm me={me} />
      <button type="button" className="btn password-toggle" aria-expanded={showPassword} onClick={() => setShowPassword(!showPassword)}>
        <KeyRound size={18} /> Ganti password <ChevronDown size={18} className={showPassword ? 'flip' : ''} />
      </button>
      <AnimatePresence initial={false}>
        {showPassword && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
            <PasswordForm />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
