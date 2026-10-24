import { Eye, EyeOff, Megaphone, School, Send, Trash2, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import { celebrate } from '../fun'
import Avatar from './Avatar'
import ConfirmDialog from './ConfirmDialog'
import Loading from './Loading'

const when = (iso) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

// Teachers post to all classes or chosen ones; students read the ones for their class.
// Opening this page counts as seeing them (the server records the last time, AnnouncementsController.List).
export default function AnnouncementsPage() {
  const me = useOutletContext()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  const { reloadMe } = me
  // keep "Baru" while the page is open: every load marks them seen, so a reload (or StrictMode's double effect) would answer isNew false
  const load = () => api('/announcements')
    .then((list) => setItems((prev) => list.map((a) => ({ ...a, isNew: a.isNew || !!prev?.find((p) => p.id === a.id)?.isNew }))))
    .catch((e) => setError(e.message))
  useEffect(() => { load() }, [])
  const hadNew = items?.some((a) => a.isNew)
  useEffect(() => { if (hadNew) reloadMe() }, [hadNew, reloadMe]) // the server marked them seen: clear the nav badge

  if (error) return <p className="error" role="alert">{error}</p>
  if (!items) return <Loading text="Memuat pengumuman..." />
  return (
    <>
      <section className="page-head">
        <h1><Megaphone className="title-icon" /> Pengumuman</h1>
        <p className="muted">{me.isTeacher ? 'Kirim pengumuman ke semua kelas atau kelas tertentu, lalu lihat siapa yang sudah membacanya.' : 'Info terbaru dari gurumu.'}</p>
      </section>
      {me.isTeacher && <NewAnnouncement onSent={load} />}
      {items.length === 0
        ? <div className="card empty"><Megaphone className="empty-icon" />Belum ada pengumuman.</div>
        : <div className="announcements">{items.map((a) => <AnnouncementCard key={a.id} a={a} teacher={me.isTeacher} onDeleted={load} />)}</div>}
    </>
  )
}

function NewAnnouncement({ onSent }) {
  const empty = { title: '', body: '', classIds: [] }
  const [form, setForm] = useState(empty)
  const [classes, setClasses] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => { api('/classes').then(setClasses).catch((e) => setMessage({ error: true, text: e.message })) }, [])

  const toggle = (id) => setForm({ ...form, classIds: form.classIds.includes(id) ? form.classIds.filter((x) => x !== id) : [...form.classIds, id] })
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/announcements', { body: form })
      setForm(empty)
      setMessage({ text: 'Pengumuman terkirim!' })
      celebrate()
      onSent()
    } catch (err) {
      setMessage({ error: true, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const all = form.classIds.length === 0
  return (
    <form className="card announce-form" onSubmit={submit}>
      <label>Judul<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={100} required placeholder="Contoh: Lagu baru minggu ini!" /></label>
      <label>Isi pengumuman<textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} maxLength={2000} required rows={4} placeholder="Tulis pesanmu untuk murid..." /></label>
      <fieldset className="audience">
        <legend>Siapa yang bisa melihat?</legend>
        <button type="button" className={`filter-chip ${all ? 'active' : ''}`} aria-pressed={all} onClick={() => setForm({ ...form, classIds: [] })}><Users size={16} /> Semua kelas</button>
        {classes.map((c) => (
          <button key={c.id} type="button" className={`filter-chip ${form.classIds.includes(c.id) ? 'active' : ''}`} aria-pressed={form.classIds.includes(c.id)} onClick={() => toggle(c.id)}>
            <School size={16} /> Kelas {c.name}
          </button>
        ))}
      </fieldset>
      <div className="announce-actions">
        <button className="btn primary" disabled={busy}><Send size={18} /> {busy ? 'Mengirim...' : 'Kirim pengumuman'}</button>
        {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
      </div>
    </form>
  )
}

function AnnouncementCard({ a, teacher, onDeleted }) {
  const [viewers, setViewers] = useState(null) // teachers: shown after "Dilihat" is clicked
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function toggleViews() {
    if (viewers) return setViewers(null)
    try { setViewers(await api(`/announcements/${a.id}/views`)) } catch (e) { setError(e.message) }
  }
  async function remove() {
    setBusy(true)
    try { await api(`/announcements/${a.id}`, { method: 'DELETE' }); onDeleted() } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <motion.article className={`card announcement ${a.isNew ? 'new' : ''}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <header>
        <span className="announce-icon" aria-hidden><Megaphone size={22} /></span>
        <div>
          <h2>{a.title} {a.isNew && <span className="new-badge">Baru</span>}</h2>
          <p className="small muted">{a.authorName} · {when(a.createdAt)}</p>
        </div>
      </header>
      <p className="announce-body">{a.body}</p>
      <div className="announce-meta">
        {a.classNames.length === 0
          ? <span className="audience-tag"><Users size={14} /> Semua kelas</span>
          : a.classNames.map((n) => <span key={n} className="audience-tag"><School size={14} /> Kelas {n}</span>)}
        {teacher && (
          <span className="announce-tools">
            <button type="button" className="btn tiny" aria-expanded={!!viewers} onClick={toggleViews}><Eye size={16} /> Dilihat {a.seenCount}/{a.targetCount} murid</button>
            <button type="button" className="btn tiny ghost" onClick={() => setConfirming(true)} aria-label="Hapus pengumuman"><Trash2 size={16} /></button>
          </span>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <AnimatePresence initial={false}>
        {viewers && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
            {viewers.length === 0
              ? <p className="muted">Belum ada murid di kelas ini.</p>
              : (
                <ol className="ranking viewer-list">
                  {viewers.map((v) => (
                    <li key={v.id}>
                      <Avatar user={v} />
                      <b className="name">
                        <Link to={`/profile/${v.id}`}>{v.fullName}</Link>
                        <span className="small muted class-name">{v.className ? `Kelas ${v.className}` : 'Tanpa kelas'}</span>
                      </b>
                      {v.lastSeenAt
                        ? <span className="seen"><Eye size={16} /> Terakhir dilihat {when(v.lastSeenAt)}</span>
                        : <span className="small muted not-seen"><EyeOff size={16} /> Belum dilihat</span>}
                    </li>
                  ))}
                </ol>
              )}
          </motion.div>
        )}
      </AnimatePresence>
      {confirming && (
        <ConfirmDialog title="Hapus pengumuman?" icon={Trash2} danger busy={busy} confirmLabel="Ya, hapus" onConfirm={remove} onClose={() => setConfirming(false)}>
          <p><b>{a.title}</b> akan dihapus untuk semua murid, termasuk catatan siapa yang sudah melihatnya.</p>
        </ConfirmDialog>
      )}
    </motion.article>
  )
}
