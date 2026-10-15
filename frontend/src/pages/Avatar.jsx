import { X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { avatarUrl } from '../api'
import { MOODS } from '../moods'

// Profile photo from Data/avatars, or the first letter of the name when there is none (or the file was removed).
// zoom: clicking the photo opens it big (not for avatars inside a link, a button can't sit in an <a>).
export default function Avatar({ user, className = '', zoom = false }) {
  const [broken, setBroken] = useState(null)
  const [open, setOpen] = useState(false)
  if (!user.avatar || broken === user.avatar) {
    return <span className={`avatar ${className}`} aria-hidden>{user.fullName[0]?.toUpperCase()}</span>
  }
  const img = <img className={`avatar ${className}`} src={avatarUrl(user.avatar)} alt="" aria-hidden onError={() => setBroken(user.avatar)} />
  if (!zoom) return img
  return (
    <>
      <button type="button" className="avatar-zoom" onClick={() => setOpen(true)} aria-label={`Lihat foto ${user.fullName}`} title="Perbesar foto">{img}</button>
      {open && <PhotoDialog user={user} onClose={() => setOpen(false)} />}
    </>
  )
}

// native <dialog>: Esc, focus trap and the backdrop come for free
function PhotoDialog({ user, onClose }) {
  const ref = useRef(null)
  useEffect(() => ref.current.showModal(), [])
  return (
    <dialog ref={ref} className="photo-dialog" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <motion.figure initial={{ scale: 0.4, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
        <img src={avatarUrl(user.avatar)} alt={`Foto profil ${user.fullName}`} />
        <figcaption>
          <b>{user.fullName}</b>
          <MoodBadge mood={user.mood} />
        </figcaption>
        <button type="button" className="photo-close" onClick={() => ref.current.close()} aria-label="Tutup"><X size={22} /></button>
      </motion.figure>
    </dialog>
  )
}

export function MoodBadge({ mood }) {
  const m = MOODS.find((x) => x.id === mood)
  return m && <span className={`mood-badge mood-${m.id}`}><m.Icon size={16} /> {m.label}</span>
}
