import { Moon, Sun } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'

// index.html sets data-theme before the first paint (saved choice, else the system setting)
export default function ThemeSwitch() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')

  function toggle() {
    const theme = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch { /* private mode: just not remembered */ }
    setDark(!dark)
  }

  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Mode gelap" title={dark ? 'Mode terang' : 'Mode gelap'}
      className={`theme-switch ${dark ? 'on' : ''}`} onClick={toggle}>
      <span className="theme-track" aria-hidden>
        <Sun size={14} />
        <Moon size={14} />
      </span>
      <motion.span className="theme-knob" layout transition={{ type: 'spring', stiffness: 500, damping: 25 }} aria-hidden>
        <motion.span key={dark} initial={{ rotate: -120, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} style={{ display: 'grid' }}>
          {dark ? <Moon size={16} /> : <Sun size={16} />}
        </motion.span>
      </motion.span>
    </button>
  )
}
