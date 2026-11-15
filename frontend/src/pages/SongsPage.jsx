import { CheckCircle2, ChevronLeft, ChevronRight, Music, Music4, Pencil, Play, RotateCcw, Mic, Search, Timer, Trash2, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { api } from '../api'
import { CARD_COLORS } from '../fun'
import { TENSES, gameStats, stars } from '../lyrics'
import AddSongForm from './AddSongForm'
import ConfirmDialog from './ConfirmDialog'
import Loading from './Loading'
import Stars from './Stars'

const PAGE_SIZE = 20
const SEARCH_DELAY_MS = 300

const actionLabel = (s) => (s.correctBlanks >= s.totalBlanks ? <><RotateCcw size={18} /> Main lagi</> : s.correctBlanks > 0 ? <><Play size={18} /> Lanjutkan</> : <><Mic size={18} /> Mulai</>)

export default function SongsPage() {
  const me = useOutletContext()
  const [songs, setSongs] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // teacher: song in the edit dialog
  const [deleting, setDeleting] = useState(null) // teacher: song in the delete dialog
  // filters and page live in the URL, so Back from a song returns to the same page
  const [params, setParams] = useSearchParams()
  const category = params.get('kategori') ?? '' // '' = semua kategori
  const tense = params.get('tense') ?? '' // '' = semua tense
  const order = params.get('urut') ?? '' // '' = judul A-Z (the server's order), 'terbaru' | 'terlama'
  const artist = params.get('penyanyi') ?? ''
  const qRaw = params.get('q') ?? '' // title search, also set by the search box in the top bar
  const q = qRaw.trim().toLowerCase()
  // change some filters / page; empty values (and page 1) are left out of the URL
  const goTo = (patch) => setParams((prev) => {
    const next = { ...Object.fromEntries(prev), page: 1, ...patch }
    return Object.fromEntries(Object.entries(next).filter(([k, v]) => v && !(k === 'page' && v === 1)).map(([k, v]) => [k, String(v)]))
  })

  // the title box updates the URL only after typing pauses
  const [text, setText] = useState(qRaw)
  const [syncedQ, setSyncedQ] = useState(qRaw)
  if (syncedQ !== qRaw) { // the URL changed (top bar search, Hapus filter, Back)
    setSyncedQ(qRaw)
    if (text.trim() !== qRaw.trim()) setText(qRaw)
  }
  useEffect(() => {
    if (text.trim() === qRaw.trim()) return
    const id = setTimeout(() => goTo({ q: text.trim() }), SEARCH_DELAY_MS)
    return () => clearTimeout(id)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  const load = () => api('/songs').then(setSongs).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!songs) return <Loading text="Memuat lagu..." />

  const stats = gameStats(songs)
  const inCategory = (s, c) => s.category.split(',').includes(c) // a song can have several, comma-separated
  const categories = [...new Set(songs.flatMap((s) => s.category.split(',')))].sort()
  const tenses = Object.keys(TENSES).filter((t) => songs.some((s) => s.tenses.includes(t))) // in TENSES order
  const artists = [...new Set(songs.map((s) => s.artist))].sort((a, b) => a.localeCompare(b))
  const searched = songs.filter((s) => (!q || s.title.toLowerCase().includes(q)) && (!artist || s.artist.toLowerCase().includes(artist.trim().toLowerCase())))
  const inCategoryShown = category ? searched.filter((s) => inCategory(s, category)) : searched
  const filtered = tense ? inCategoryShown.filter((s) => s.tenses.includes(tense)) : inCategoryShown
  // shortcut: songs have no created date, so "newest" = highest id (ids only grow); add Song.CreatedAt if real dates are needed
  const shown = order ? filtered.toSorted((a, b) => (order === 'terbaru' ? b.id - a.id : a.id - b.id)) : filtered
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const page = Math.min(Math.max(1, Number(params.get('page')) || 1), pageCount)
  const first = (page - 1) * PAGE_SIZE
  const visible = shown.slice(first, first + PAGE_SIZE)
  const changePage = (p) => {
    goTo({ page: p })
    document.querySelector('.song-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <div className="section-head">
        <h1><Music className="title-icon" /> {q ? <>Hasil untuk &ldquo;{params.get('q').trim()}&rdquo;</> : 'Daftar Lagu'}</h1>
        <span className="small muted">{stats.songsDone} dari {songs.length} lagu tamat</span>
      </div>
      {me.isTeacher && <AddSongForm categories={categories} onCreated={load} />}
      <div className="song-filters" role="search" aria-label="Filter lagu">
        <label className="song-filter title-filter">
          <span>Judul</span>
          <span className="filter-input"><Search size={18} aria-hidden /><input type="search" placeholder="Cari judul lagu..." value={text} onChange={(e) => setText(e.target.value)} /></span>
        </label>
        <label className="song-filter">
          <span>Penyanyi</span>
          <input type="search" list="artist-list" placeholder="Semua penyanyi" value={artist} onChange={(e) => goTo({ penyanyi: e.target.value })} />
          <datalist id="artist-list">{artists.map((a) => <option key={a} value={a} />)}</datalist>
        </label>
        <label className="song-filter">
          <span>Kategori</span>
          <select value={category} onChange={(e) => goTo({ kategori: e.target.value })}>
            <option value="">Semua kategori ({searched.length})</option>
            {categories.map((c) => <option key={c} value={c}>{c} ({searched.filter((s) => inCategory(s, c)).length})</option>)}
          </select>
        </label>
        <label className="song-filter">
          <span>Tense</span>
          <select value={tense} onChange={(e) => goTo({ tense: e.target.value })}>
            <option value="">Semua tense ({inCategoryShown.length})</option>
            {tenses.map((t) => <option key={t} value={t}>{TENSES[t].label} ({inCategoryShown.filter((s) => s.tenses.includes(t)).length})</option>)}
          </select>
        </label>
        <label className="song-filter">
          <span>Urutkan</span>
          <select value={order} onChange={(e) => goTo({ urut: e.target.value })}>
            <option value="">Judul A–Z</option>
            <option value="terbaru">Terbaru</option>
            <option value="terlama">Terlama</option>
          </select>
        </label>
      </div>
      {songs.length === 0 ? (
        <div className="card empty"><Music4 className="empty-icon" />Belum ada lagu. Minta gurumu menambahkan lagu ya!</div>
      ) : shown.length === 0 ? (
        <div className="card empty"><Music4 className="empty-icon" />Belum ada lagu dengan filter ini. <button type="button" className="btn tiny" onClick={() => goTo({ q: '', penyanyi: '', kategori: '', tense: '' })}>Hapus filter</button></div>
      ) : (
        <>
        <div className="song-grid">
          {visible.map((s, i) => {
            const done = s.totalBlanks > 0 && s.correctBlanks >= s.totalBlanks
            return (
              <motion.div
                key={s.id}
                className={`song-card c-${CARD_COLORS[(first + i) % CARD_COLORS.length]}`}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, type: 'spring', stiffness: 220, damping: 20 }}
                whileHover={{ y: -6 }}
              >
                <Link to={`/songs/${s.id}`} className="song-link">
                  <div className="thumb">
                    <img src={`https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" />
                    <span className="play-badge" aria-hidden><Play size={20} fill="currentColor" /></span>
                    {done && <span className="done-badge"><Trophy size={14} /> Tamat!</span>}
                  </div>
                  <h3>{s.title}</h3>
                </Link>
                <div className="chips">
                  {s.tenses.map((t) => <span key={t} className={`chip tense-${t}`}>{TENSES[t]?.label ?? t}</span>)}
                </div>
                <div className="song-score">
                  <Stars count={stars(s.correctBlanks, s.totalBlanks)} />
                  <span className="small">{s.correctBlanks}/{s.totalBlanks} <CheckCircle2 size={16} className="ok" /></span>
                </div>
                <div className="mini-bar" role="progressbar" aria-label={`Progres ${s.title}`} aria-valuenow={s.correctBlanks} aria-valuemin={0} aria-valuemax={s.totalBlanks}>
                  <div style={{ width: `${s.totalBlanks ? (s.correctBlanks / s.totalBlanks) * 100 : 0}%` }} />
                </div>
                <Link to={`/songs/${s.id}`} className={`btn ${done ? '' : 'primary'}`} tabIndex={-1} aria-hidden>{actionLabel(s)}</Link>
                {me.isTeacher && (
                  <div className="teacher-tools">
                    <Link to={`/songs/${s.id}/sync`} className="small teacher-link"><Timer size={16} /> Atur waktu lirik</Link>
                    <button type="button" className="btn tiny ghost" onClick={() => setEditing(s)} aria-label={`Edit ${s.title}`}><Pencil size={16} /></button>
                    <button type="button" className="btn tiny ghost" onClick={() => setDeleting(s)} aria-label={`Hapus ${s.title}`}><Trash2 size={16} /></button>
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>
        {pageCount > 1 && (
          <nav className="pagination" aria-label="Halaman lagu">
            <button type="button" className="filter-chip" disabled={page === 1} onClick={() => changePage(page - 1)} aria-label="Halaman sebelumnya"><ChevronLeft size={18} /></button>
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
              <button key={p} type="button" className={`filter-chip ${p === page ? 'active' : ''}`} aria-current={p === page ? 'page' : undefined} onClick={() => changePage(p)}>{p}</button>
            ))}
            <button type="button" className="filter-chip" disabled={page === pageCount} onClick={() => changePage(page + 1)} aria-label="Halaman berikutnya"><ChevronRight size={18} /></button>
            <span className="small muted">{first + 1}–{first + visible.length} dari {shown.length} lagu</span>
          </nav>
        )}
        </>
      )}
      {editing && <EditSongDialog song={editing} categories={categories} onSaved={load} onClose={() => setEditing(null)} />}
      {deleting && <DeleteSongDialog song={deleting} onDeleted={load} onClose={() => setDeleting(null)} />}
    </>
  )
}

function EditSongDialog({ song, categories, onSaved, onClose }) {
  const [form, setForm] = useState({ title: song.title, artist: song.artist, category: song.category.split(',').join(', ') })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  async function save() {
    if (!form.title.trim() || !form.artist.trim()) return setError('Judul dan penyanyi wajib diisi.')
    setBusy(true)
    try { await api(`/songs/${song.id}`, { method: 'PUT', body: form }); onSaved(); onClose() } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <ConfirmDialog title="Edit lagu" icon={Pencil} busy={busy} confirmLabel={busy ? 'Menyimpan...' : 'Simpan'} onConfirm={save} onClose={onClose}>
      <div className="song-edit">
        <label>Judul<input value={form.title} onChange={set('title')} maxLength={100} required autoComplete="off" /></label>
        <label>Penyanyi<input value={form.artist} onChange={set('artist')} maxLength={100} required autoComplete="off" /></label>
        <label>Kategori<input value={form.category} onChange={set('category')} maxLength={100} list="edit-song-categories" autoComplete="off" />
          <span className="small">Boleh lebih dari satu, pisahkan dengan koma</span>
        </label>
        <datalist id="edit-song-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </ConfirmDialog>
  )
}

function DeleteSongDialog({ song, onDeleted, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function remove() {
    setBusy(true)
    try { await api(`/songs/${song.id}`, { method: 'DELETE' }); onDeleted(); onClose() } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <ConfirmDialog title="Hapus lagu?" icon={Trash2} danger busy={busy} confirmLabel="Ya, hapus" onConfirm={remove} onClose={onClose}>
      <p><b>{song.title}</b> tidak akan muncul lagi untuk murid. Poin yang sudah mereka dapat dari lagu ini tetap tersimpan.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </ConfirmDialog>
  )
}
