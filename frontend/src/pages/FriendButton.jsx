import { Check, Clock, UserCheck, UserMinus, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api'
import ConfirmDialog from './ConfirmDialog'

// The friend action(s) for one student, from the viewer's side. friendship: { status, requestId } (backend FriendStatus).
// onChange runs after any change, so the page can reload its data.
export default function FriendButton({ userId, name, friendship, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false) // the unfriend dialog

  async function run(path, method = 'POST', body) {
    setBusy(true)
    setError('')
    try {
      await api(path, { method, body })
      setConfirming(false)
      await onChange?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const send = () => run('/friends/requests', 'POST', { userId })
  const remove = () => run(`/friends/${userId}`, 'DELETE')

  const { status, requestId } = friendship
  return (
    <span className="friend-actions">
      {status === 'none' && <button type="button" className="btn tiny primary" disabled={busy} onClick={send}><UserPlus size={16} /> Tambah teman</button>}
      {status === 'outgoing' && (
        <>
          <span className="small muted"><Clock size={14} /> Menunggu</span>
          <button type="button" className="btn tiny ghost" disabled={busy} onClick={remove} aria-label={`Batalkan permintaan ke ${name}`}>Batal</button>
        </>
      )}
      {status === 'incoming' && (
        <>
          <button type="button" className="btn tiny primary" disabled={busy} onClick={() => run(`/friends/requests/${requestId}/accept`)}><Check size={16} /> Terima</button>
          <button type="button" className="btn tiny ghost" disabled={busy} onClick={() => run(`/friends/requests/${requestId}/reject`)} aria-label={`Tolak permintaan dari ${name}`}><X size={16} /> Tolak</button>
        </>
      )}
      {status === 'friends' && (
        <>
          <span className="small friend-ok"><UserCheck size={16} /> Berteman</span>
          <button type="button" className="btn tiny ghost" disabled={busy} onClick={() => setConfirming(true)} aria-label={`Hapus ${name} dari teman`}><UserMinus size={16} /></button>
        </>
      )}
      {error && <span className="error small" role="alert">{error}</span>}
      {confirming && (
        <ConfirmDialog title="Hapus teman?" icon={UserMinus} danger busy={busy} confirmLabel="Ya, hapus" onConfirm={remove} onClose={() => setConfirming(false)}>
          <p><b>{name}</b> akan dihapus dari daftar temanmu. Kalian bisa berteman lagi nanti dengan mengirim permintaan baru.</p>
        </ConfirmDialog>
      )}
    </span>
  )
}
