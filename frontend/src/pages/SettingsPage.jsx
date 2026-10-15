import { ArrowLeft, KeyRound, Settings } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'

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
      <h2><KeyRound className="title-icon" /> Ganti password</h2>
      <label>Password lama<input type="password" value={form.currentPassword} onChange={set('currentPassword')} required autoComplete="current-password" /></label>
      <label>Password baru<input type="password" value={form.newPassword} onChange={set('newPassword')} minLength={4} required autoComplete="new-password" /></label>
      <label>Ulangi password baru<input type="password" value={form.confirm} onChange={set('confirm')} minLength={4} required autoComplete="new-password" /></label>
      <button className="btn primary" disabled={busy}><KeyRound size={18} /> {busy ? 'Menyimpan...' : 'Simpan password'}</button>
      {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
    </form>
  )
}

export default function SettingsPage() {
  return (
    <>
      <div className="player-head">
        <Link to="/profile" className="back"><ArrowLeft size={18} /> Profil</Link>
        <h1><Settings className="title-icon" /> Pengaturan</h1>
      </div>
      <PasswordForm />
    </>
  )
}
