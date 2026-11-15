import { Music, Radio, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { connectLive } from '../live'
import { classLabel } from '../lyrics'
import Avatar from './Avatar'

const time = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

// Teacher only: students with the app open right now and the song each one has open, pushed over the live socket.
export default function LivePage() {
  const me = useOutletContext()
  const [students, setStudents] = useState(null) // null = waiting for the first list
  const [connected, setConnected] = useState(true)

  useEffect(() => {
    if (!me.isTeacher) return
    const live = connectLive({ onMessage: setStudents, onStatus: setConnected })
    return () => live.close()
  }, [me.isTeacher])

  if (!me.isTeacher) return <p className="error">Halaman ini khusus guru.</p>

  const playing = students?.filter((s) => s.songId) ?? []
  return (
    <>
      <section className="page-head">
        <h1><Radio className="title-icon" /> Pantau Murid</h1>
        <p className="muted">Murid yang sedang membuka aplikasi saat ini dan lagu yang sedang mereka mainkan. Diperbarui otomatis.</p>
      </section>
      {!connected && <p className="error live-status" role="status"><WifiOff size={18} /> Koneksi terputus, mencoba menyambung lagi...</p>}
      {students && (
        <p className="live-summary" role="status">
          <b>{students.length}</b> murid online · <b>{playing.length}</b> sedang bermain
        </p>
      )}
      <section className="card live-list" aria-label="Murid online">
        {!students ? <p className="muted">Menghubungkan...</p>
          : students.length === 0 ? <p className="muted">Belum ada murid yang online. Daftar ini terisi sendiri saat murid membuka aplikasi.</p>
          : (
            <ul>
              {students.map((s) => (
                <li key={s.userId}>
                  <Avatar user={s} />
                  <span className="live-name">
                    <Link to={`/profile/${s.userId}`}>{s.fullName}</Link>
                    <span className="small muted">{s.className ? classLabel(s.className) : 'Tanpa kelas'} · online sejak {time(s.onlineSince)}</span>
                  </span>
                  {s.songId
                    ? <span className="live-song"><Music size={16} /> {s.songTitle} <span className="small muted">sejak {time(s.songSince)}</span></span>
                    : <span className="small muted">Tidak sedang bermain</span>}
                </li>
              ))}
            </ul>
          )}
      </section>
    </>
  )
}
