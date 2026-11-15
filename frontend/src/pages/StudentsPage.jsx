import { Check, Copy, Dices, Pencil, Plus, Trash2, UserPlus, Users, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import { makePassword } from '../lyrics'
import Avatar from './Avatar'
import Loading from './Loading'

const ALL = 'all'
const NONE = 'none'
const classIdOf = (filter) => (filter === ALL || filter === NONE ? null : filter)

function ClassSelect({ classes, value, onChange, id }) {
  return (
    <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">Tanpa kelas</option>
      {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  )
}

// Teacher only: create student accounts (kids can't register themselves) and group them into classes.
export default function StudentsPage() {
  const me = useOutletContext()
  const [classes, setClasses] = useState(null)
  const [students, setStudents] = useState(null)
  const [filter, setFilter] = useState(ALL)
  const [error, setError] = useState('')

  const reload = useCallback(
    () => Promise.all([api('/classes'), api('/students')])
      .then(([c, s]) => { setClasses(c); setStudents(s) })
      .catch((e) => setError(e.message)),
    [],
  )
  useEffect(() => { if (me.isTeacher) reload() }, [me.isTeacher, reload])

  if (!me.isTeacher) return <p className="error">Halaman ini khusus guru.</p>
  if (error) return <p className="error" role="alert">{error}</p>
  if (!classes || !students) return <Loading text="Memuat murid..." />

  // a deleted class can leave the filter pointing at nothing
  const current = classIdOf(filter) && classes.find((c) => c.id === filter)
  const activeFilter = classIdOf(filter) && !current ? ALL : filter
  const shown = students.filter((s) => activeFilter === ALL || (activeFilter === NONE ? s.classId === null : s.classId === activeFilter))
  const className = (id) => classes.find((c) => c.id === id)?.name

  return (
    <>
      <section className="page-head">
        <h1><Users className="title-icon" /> Murid & Kelas</h1>
        <p className="muted">Buat akun untuk murid, lalu kelompokkan sesuai kelasnya. Murid tidak bisa mendaftar sendiri.</p>
      </section>

      <div className="class-bar" role="tablist" aria-label="Filter kelas">
        <FilterChip active={activeFilter === ALL} onClick={() => setFilter(ALL)}>Semua <b>{students.length}</b></FilterChip>
        {classes.map((c) => (
          <FilterChip key={c.id} active={activeFilter === c.id} onClick={() => setFilter(c.id)}>{c.name} <b>{c.studentCount}</b></FilterChip>
        ))}
        <FilterChip active={activeFilter === NONE} onClick={() => setFilter(NONE)}>Tanpa kelas <b>{students.filter((s) => s.classId === null).length}</b></FilterChip>
        <NewClassForm onCreated={(c) => reload().then(() => setFilter(c.id))} />
      </div>

      {current && <ClassActions key={current.id} cls={current} onChanged={reload} onDeleted={() => { setFilter(ALL); reload() }} />}

      <div className="students-layout">
        <AddStudentForm classes={classes} defaultClassId={classIdOf(activeFilter)} onCreated={reload} />

        <section className="card student-list" aria-label="Daftar murid">
          {shown.length === 0 ? (
            <div className="empty"><Users className="empty-icon" />Belum ada murid {activeFilter === ALL ? '' : 'di sini'}. Tambahkan lewat formulir.</div>
          ) : (
            <>
              <div className="student-row head" aria-hidden>
                <span>Nama lengkap</span><span>Username</span><span>Kelas</span><span>Soal benar</span><span />
              </div>
              <AnimatePresence initial={false}>
                {shown.map((s) => (
                  <StudentRow key={s.id} student={s} classes={classes} className={className(s.classId)} onChanged={reload} />
                ))}
              </AnimatePresence>
            </>
          )}
        </section>
      </div>
    </>
  )
}

function FilterChip({ active, onClick, children }) {
  return <button type="button" role="tab" aria-selected={active} className={`filter-chip ${active ? 'active' : ''}`} onClick={onClick}>{children}</button>
}

function NewClassForm({ onCreated }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    try {
      const c = await api('/classes', { body: { name } })
      setName('')
      setError('')
      onCreated(c)
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <form className="new-class" onSubmit={submit}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Kelas baru, mis. 3A" aria-label="Nama kelas baru" maxLength={40} required />
      <button className="btn tiny primary"><Plus size={16} /> Kelas</button>
      {error && <span className="error small" role="alert">{error}</span>}
    </form>
  )
}

function ClassActions({ cls, onChanged, onDeleted }) {
  const [renaming, setRenaming] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [name, setName] = useState(cls.name)
  const [error, setError] = useState('')
  async function rename(e) {
    e.preventDefault()
    try {
      await api(`/classes/${cls.id}`, { method: 'PUT', body: { name } })
      setRenaming(false)
      setError('')
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }
  async function remove() {
    try {
      await api(`/classes/${cls.id}`, { method: 'DELETE' })
      onDeleted()
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <div className="class-actions">
      {renaming ? (
        <form className="row-form" onSubmit={rename}>
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nama kelas" maxLength={40} required autoFocus />
          <button className="btn tiny primary"><Check size={16} /> Simpan</button>
          <button type="button" className="btn tiny ghost" onClick={() => { setRenaming(false); setName(cls.name) }}>Batal</button>
        </form>
      ) : confirming ? (
        <>
          <span>Hapus kelas <b>{cls.name}</b>? Muridnya tidak ikut terhapus, hanya jadi “tanpa kelas”.</span>
          <button className="btn tiny danger" onClick={remove}><Trash2 size={16} /> Ya, hapus</button>
          <button className="btn tiny ghost" onClick={() => setConfirming(false)}>Batal</button>
        </>
      ) : (
        <>
          <b>{cls.name}</b>
          <button className="btn tiny" onClick={() => setRenaming(true)}><Pencil size={16} /> Ganti nama</button>
          <button className="btn tiny" onClick={() => setConfirming(true)}><Trash2 size={16} /> Hapus kelas</button>
        </>
      )}
      {error && <span className="error small" role="alert">{error}</span>}
    </div>
  )
}

function AddStudentForm({ classes, defaultClassId, onCreated }) {
  const empty = { fullName: '', username: '', password: '' }
  const [form, setForm] = useState(empty)
  const [classId, setClassId] = useState(defaultClassId)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  // follow the class filter so adding a whole class is quick
  const [prevDefault, setPrevDefault] = useState(defaultClassId)
  if (prevDefault !== defaultClassId) {
    setPrevDefault(defaultClassId)
    setClassId(defaultClassId)
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/students', { body: { ...form, classId } })
      // show the credentials once so the teacher can hand them to the kid
      setMessage({ created: form })
      setForm(empty)
      onCreated()
    } catch (err) {
      setMessage({ error: true, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card add-student" onSubmit={submit}>
      <h2><UserPlus className="title-icon" /> Tambah murid</h2>
      <label>Nama lengkap<input value={form.fullName} onChange={set('fullName')} maxLength={60} required autoComplete="off" /></label>
      <label>
        Username
        <input value={form.username} onChange={set('username')} minLength={3} maxLength={20} pattern="[A-Za-z0-9._\-]+" title="Huruf, angka, titik, - atau _ (tanpa spasi)" required autoComplete="off" />
        <span className="small muted">Tanpa spasi, mis. budi.s</span>
      </label>
      {/* plain text on purpose: the teacher reads it out / writes it down for the kid */}
      <label>
        Password
        <span className="password-row">
          <input value={form.password} onChange={set('password')} minLength={4} required autoComplete="off" />
          <button type="button" className="btn tiny" onClick={() => setForm({ ...form, password: makePassword() })}><Dices size={16} /> Buatkan</button>
        </span>
      </label>
      <label>Kelas<ClassSelect classes={classes} value={classId} onChange={setClassId} /></label>
      <button className="btn primary" disabled={busy}><UserPlus size={18} /> {busy ? 'Menyimpan...' : 'Buat akun'}</button>
      {message?.created && <CreatedAccount account={message.created} />}
      {message?.error && <p className="error" role="status">{message.text}</p>}
    </form>
  )
}

// The new login, shown once with copy buttons so the teacher can paste it into a chat or a note for the kid.
function CreatedAccount({ account }) {
  const [copied, setCopied] = useState(null) // which button just copied
  const copy = (key, text) => navigator.clipboard.writeText(text).then(() => setCopied(key), () => setCopied('fail'))
  const all = `Nama: ${account.fullName}\nUsername: ${account.username}\nPassword: ${account.password}\nMasuk di: ${location.origin}/login`
  const copyButton = (k, text, label) => (
    <button type="button" className="btn tiny ghost" onClick={() => copy(k, text)} aria-label={label}>
      {copied === k ? <Check size={16} /> : <Copy size={16} />}
    </button>
  )
  return (
    <div className="created-account" role="status">
      <p>Akun <b>{account.fullName}</b> dibuat.</p>
      <dl>
        <dt>Username</dt><dd><code>{account.username}</code>{copyButton('user', account.username, 'Salin username')}</dd>
        <dt>Password</dt><dd><code>{account.password}</code>{copyButton('pass', account.password, 'Salin password')}</dd>
      </dl>
      <button type="button" className="btn tiny" onClick={() => copy('all', all)}>
        {copied === 'all' ? <><Check size={16} /> Tersalin</> : <><Copy size={16} /> Salin semua</>}
      </button>
      {copied === 'fail' && <span className="small error">Gagal menyalin, salin manual ya.</span>}
    </div>
  )
}

function StudentRow({ student, classes, className, onChanged }) {
  const [mode, setMode] = useState(null) // null | 'edit' | 'delete'
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')

  function startEdit() {
    setForm({ fullName: student.fullName, classId: student.classId, password: '' })
    setError('')
    setMode('edit')
  }
  async function run(request) {
    try {
      await request()
      setMode(null)
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }
  const save = (e) => {
    e.preventDefault()
    run(() => api(`/students/${student.id}`, { method: 'PUT', body: form }))
  }

  return (
    <motion.div layout="position" className={`student-row ${mode ? 'editing' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}>
      {mode === 'edit' ? (
        <form className="student-edit" onSubmit={save}>
          <label>Nama lengkap<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} maxLength={60} required autoFocus /></label>
          <label>Kelas<ClassSelect classes={classes} value={form.classId} onChange={(classId) => setForm({ ...form, classId })} /></label>
          <label>Password baru<input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Kosongkan jika tetap" minLength={4} autoComplete="off" /></label>
          <div className="row-form">
            <button className="btn tiny primary"><Check size={16} /> Simpan</button>
            <button type="button" className="btn tiny ghost" onClick={() => setMode(null)}><X size={16} /> Batal</button>
          </div>
        </form>
      ) : (
        <>
          <span className="name"><Avatar user={student} className="small-avatar" zoom /><Link to={`/profile/${student.id}`}>{student.fullName}</Link></span>
          <code>{student.username}</code>
          <span>{className ? <span className="class-tag">{className}</span> : <span className="muted small">Tanpa kelas</span>}</span>
          <span><b>{student.solved}</b> <span className="muted small">soal</span></span>
          <span className="row-actions">
            {mode === 'delete' ? (
              <>
                <button className="btn tiny danger" onClick={() => run(() => api(`/students/${student.id}`, { method: 'DELETE' }))}><Trash2 size={16} /> Hapus</button>
                <button className="btn tiny ghost" onClick={() => setMode(null)}>Batal</button>
              </>
            ) : (
              <>
                <button className="btn tiny" onClick={startEdit} aria-label={`Ubah ${student.fullName}`}><Pencil size={16} /> Ubah</button>
                <button className="btn tiny ghost" onClick={() => setMode('delete')} aria-label={`Hapus ${student.fullName}`}><Trash2 size={16} /></button>
              </>
            )}
          </span>
          {mode === 'delete' && <p className="delete-warn small">Hapus akun <b>{student.fullName}</b>? Semua progresnya ikut terhapus dan tidak bisa dikembalikan.</p>}
        </>
      )}
      {error && <p className="error small" role="alert">{error}</p>}
    </motion.div>
  )
}
