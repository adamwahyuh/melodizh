import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'

// A yes/no question in a native <dialog> (Esc, focus trap and backdrop for free), instead of window.confirm.
// Rendered only while open; onClose runs on cancel, Esc or a click on the backdrop.
export default function ConfirmDialog({ title, children, confirmLabel, icon: Icon, danger = false, busy = false, onConfirm, onClose }) {
  const ref = useRef(null)
  useEffect(() => ref.current.showModal(), [])
  return (
    <dialog ref={ref} className="confirm-dialog" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="confirm-title">
      <motion.div className="card" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
        {Icon && <span className={`confirm-icon ${danger ? 'danger' : ''}`} aria-hidden><Icon size={30} /></span>}
        <h2 id="confirm-title">{title}</h2>
        <div className="muted">{children}</div>
        <div className="confirm-actions">
          <button type="button" className="btn ghost" onClick={() => ref.current.close()} autoFocus>Batal</button>
          <button type="button" className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </motion.div>
    </dialog>
  )
}
