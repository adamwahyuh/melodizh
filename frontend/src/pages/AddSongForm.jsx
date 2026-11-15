import { ListPlus, Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { categoryFromGenre, songFromVideo, youtubeId } from '../lyrics'

// Teacher only: the server fetches the lyrics from the video's YouTube captions and picks the questions itself.
export default function AddSongForm({ categories, onCreated }) {
  const empty = { title: '', artist: '', youtubeId: '', category: '' }
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [fetchedId, setFetchedId] = useState(null) // video whose details came back (or failed)
  const filled = useRef({ title: '', artist: '', category: '' }) // last auto-filled values; fields the teacher edited are left alone
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  // set auto-filled values, but only into fields that are empty or still hold the previous auto-fill
  function fill(guess) {
    const prev = filled.current
    filled.current = { ...prev, ...guess }
    setForm((f) => {
      const next = { ...f }
      for (const k in guess) if (guess[k] && (!f[k].trim() || f[k] === prev[k])) next[k] = guess[k]
      return next
    })
  }

  // fill title, artist and category from the video as soon as a valid link is in the box
  const videoId = youtubeId(form.youtubeId)
  const looking = videoId && videoId !== fetchedId
  useEffect(() => {
    if (!videoId) return
    let stale = false
    fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(async (video) => {
        if (stale || !video) return
        const guess = songFromVideo(video)
        fill({ title: guess.title.slice(0, 100), artist: guess.artist.slice(0, 100) })
        // YouTube has no genre, so look the song up on iTunes
        const found = await fetch(`https://itunes.apple.com/search?entity=song&limit=1&term=${encodeURIComponent(`${guess.artist} ${guess.title}`)}`).then((r) => r.json())
        if (!stale) fill({ category: categoryFromGenre(found.results?.[0]?.primaryGenreName) })
      })
      .catch(() => {}) // no (full) autofill; the teacher types the rest
      .finally(() => { if (!stale) setFetchedId(videoId) })
    return () => { stale = true }
  }, [videoId])

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const song = await api('/songs', { body: form })
      setMessage({ text: <><b>{form.title}</b> ditambahkan: {song.lines} baris lirik, {song.blanks} soal. <Link to={`/songs/${song.id}/sync`}><Timer size={14} /> Rapikan waktunya</Link></> })
      setForm(empty)
      filled.current = { title: '', artist: '', category: '' }
      onCreated()
    } catch (err) {
      setMessage({ error: true, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="card add-song">
      <summary><ListPlus className="title-icon" /> Tambah lagu</summary>
      <form onSubmit={submit}>
        <p className="small muted">Lirik diambil dari teks (captions) bahasa Inggris video YouTube-nya, dan soal dipilih otomatis.</p>
        <label>Link video YouTube<input value={form.youtubeId} onChange={set('youtubeId')} placeholder="https://www.youtube.com/watch?v=..." required autoComplete="off" />
          <span className="small muted" role="status">{looking ? 'Mengambil judul, penyanyi, dan kategori...' : 'Judul, penyanyi, dan kategori terisi otomatis, boleh diubah'}</span>
        </label>
        <label>Judul<input value={form.title} onChange={set('title')} maxLength={100} required autoComplete="off" /></label>
        <label>Penyanyi<input value={form.artist} onChange={set('artist')} maxLength={100} required autoComplete="off" /></label>
        <label>
          Kategori<input value={form.category} onChange={set('category')} list="song-categories" placeholder="Pop" autoComplete="off" />
          <span className="small muted">Boleh lebih dari satu, pisahkan dengan koma</span>
        </label>
        <datalist id="song-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <button className="btn primary" disabled={busy}><ListPlus size={18} /> {busy ? 'Mengambil lirik dari YouTube...' : 'Tambah lagu'}</button>
        {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
      </form>
    </details>
  )
}
