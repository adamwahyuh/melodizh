import { Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { XP_PER_LEVEL, levelFor } from '../lyrics'

export default function LevelCard({ xp }) {
  const { level, xpInLevel } = levelFor(xp)
  return (
    <div className="card level-card">
      <div className="level-top">
        <motion.span className="level-badge" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} aria-hidden>
          {level}
        </motion.span>
        <div>
          <b>Level {level}</b>
          <span className="small muted"><Zap size={14} /> {xp} XP · {XP_PER_LEVEL - xpInLevel} XP lagi ke level {level + 1}</span>
        </div>
      </div>
      <div className="xp-bar" role="progressbar" aria-label={`XP menuju level ${level + 1}`} aria-valuenow={xpInLevel} aria-valuemin={0} aria-valuemax={XP_PER_LEVEL}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${(xpInLevel / XP_PER_LEVEL) * 100}%` }} transition={{ delay: 0.2, duration: 0.8, ease: 'easeOut' }} />
      </div>
      <span className="small muted">Setiap soal yang benar = +10 XP</span>
    </div>
  )
}
