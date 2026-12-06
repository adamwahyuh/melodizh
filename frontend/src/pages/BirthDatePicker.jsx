import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const daysIn = (y, m) => new Date(y, m, 0).getDate() // m is 1-based
const pad = (n) => String(n).padStart(2, '0')
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const TODAY = new Date()

// Latest pickable birth date: 5 years before today (minimum age 5), Feb 29 -> Feb 28 (same as the server's AddYears(-5)).
function latest() {
  const y = TODAY.getFullYear() - 5, m = TODAY.getMonth() + 1
  return { y, m, d: Math.min(TODAY.getDate(), daysIn(y, m)) }
}

// One pill that pops open a grid of chips; options are [value, text] pairs.
function Pick({ label, value, options, cols, className, onPick }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    // start on the picked chip (scrolls the long year list to it)
    ref.current.querySelector('[role=option][aria-selected=true], [role=option]')?.focus()
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current.contains(e.target))) setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [open])

  const text = options.find(([v]) => v === value)?.[1]
  return (
    <div className={`fun-select ${className}`} ref={ref}>
      <motion.button type="button" className="fun-trigger" whileHover={{ y: -3, rotate: -2 }} whileTap={{ scale: 0.92 }} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <small>{label}</small>
        <b>{text ?? 'Pilih'}</b>
        <ChevronDown size={18} aria-hidden />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div role="listbox" aria-label={label} className="fun-menu" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
            initial={{ opacity: 0, scale: 0.85, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.85, y: -10 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
            {options.map(([v, t]) => (
              <motion.button key={v} type="button" role="option" aria-selected={v === value} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} onClick={() => { onPick(v); setOpen(false) }}>{t}</motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// Year -> month -> day dropdowns instead of the browser's date box; value is 'YYYY-MM-DD' or '' until all three are picked.
export default function BirthDatePicker({ value, onChange, required }) {
  const max = latest()
  const [p, setP] = useState(() => {
    const [y, m, d] = value ? value.split('-').map(Number) : []
    return { y, m, d }
  })
  const lastMonth = (y) => (y === max.y ? max.m : 12)
  const lastDay = (y, m) => (y === max.y && m === max.m ? max.d : y && m ? daysIn(y, m) : 31)

  function set(k, v) {
    const n = { ...p, [k]: v }
    // a new year/month can make the picked month/day impossible: clear it so the kid picks again
    if (n.m > lastMonth(n.y)) n.m = undefined
    if (n.d > lastDay(n.y, n.m)) n.d = undefined
    setP(n)
    onChange(n.y && n.m && n.d ? `${n.y}-${pad(n.m)}-${pad(n.d)}` : '')
  }

  return (
    <fieldset className="birth-picker">
      <legend>Tanggal lahir{required && <span className="req" aria-hidden>*</span>}</legend>
      <div className="birth-pills">
        <Pick label="Tahun" className="pill-year" cols={5} value={p.y} onPick={(v) => set('y', v)}
          options={range(1900, max.y).reverse().map((y) => [y, y])} />
        <Pick label="Bulan" className="pill-month" cols={3} value={p.m} onPick={(v) => set('m', v)}
          options={MONTHS.slice(0, lastMonth(p.y)).map((name, i) => [i + 1, name])} />
        <Pick label="Hari" className="pill-day" cols={7} value={p.d} onPick={(v) => set('d', v)}
          options={range(1, lastDay(p.y, p.m)).map((d) => [d, d])} />
      </div>
    </fieldset>
  )
}
