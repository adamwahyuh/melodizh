import { CheckCircle2, RefreshCw, Search, Wrench } from 'lucide-react'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import { classLabel } from '../lyrics'

const when = (iso) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

// Teacher only: check for and repair songs a student answered completely but that never got marked finished
// (MaintenanceController). The player marks them itself now; this is the safety net if the bug comes back.
export default function MaintenancePage() {
  const me = useOutletContext()
  const [stuck, setStuck] = useState(null) // null = not checked yet
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  if (!me.isTeacher) return <p className="error">Halaman ini khusus guru.</p>

  async function run(action) {
    setBusy(true)
    setMessage(null)
    try {
      if (action === 'fix') {
        const { fixed } = await api('/maintenance/completions/fix', { method: 'POST' })
        setMessage({ text: fixed ? `${fixed} lagu sudah ditandai tamat.` : 'Tidak ada yang perlu diperbaiki.' })
      }
      setStuck(await api('/maintenance/completions'))
    } catch (e) {
      setMessage({ error: true, text: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="page-head">
        <h1><Wrench className="title-icon" /> Perawatan</h1>
        <p className="muted">Cek dan perbaiki data murid yang tidak sesuai.</p>
      </section>
      <section className="card maintenance">
        <h2>Lagu yang belum tercatat tamat</h2>
        <p className="muted">Murid sudah menjawab semua soal di sebuah lagu, tapi lagunya masih muncul sebagai &ldquo;sedang dimainkan&rdquo;. Memperbaikinya menandai lagu itu tamat pada waktu jawaban terakhir murid. Poin tidak berubah.</p>
        <div className="maintenance-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => run('check')}>
            {stuck ? <RefreshCw size={18} /> : <Search size={18} />} {busy ? 'Memeriksa...' : stuck ? 'Cek lagi' : 'Cek sekarang'}
          </button>
          {stuck?.length > 0 && (
            <button type="button" className="btn primary" disabled={busy} onClick={() => run('fix')}><Wrench size={18} /> Perbaiki {stuck.length} lagu</button>
          )}
        </div>
        {message && <p className={message.error ? 'error' : 'success'} role="status">{message.text}</p>}
        {stuck?.length === 0 && !message && <p className="success" role="status"><CheckCircle2 size={18} /> Semua data sudah benar.</p>}
        {stuck?.length > 0 && (
          <div className="table-scroll">
            <table className="maintenance-table">
              <thead><tr><th>Murid</th><th>Kelas</th><th>Lagu</th><th>Soal</th><th>Jawaban terakhir</th></tr></thead>
              <tbody>
                {stuck.map((x) => (
                  <tr key={`${x.userId}-${x.songId}`}>
                    <td><Link to={`/profile/${x.userId}`}>{x.fullName}</Link></td>
                    <td>{x.className ? classLabel(x.className) : 'Tanpa kelas'}</td>
                    <td>{x.songTitle}</td>
                    <td>{x.blanks}</td>
                    <td>{when(x.lastAnswerAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
