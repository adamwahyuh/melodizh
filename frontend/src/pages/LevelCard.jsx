import { Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { POINTS_PER_CORRECT, POINTS_PER_LEVEL, levelFor } from '../lyrics'

export default function LevelCard({ points }) {
  const { level, pointsInLevel } = levelFor(points)
  return (
    <div className="card level-card">
      <div className="level-top">
        <motion.span className="level-badge" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} aria-hidden>
          {level}
        </motion.span>
        <div>
          <b>Level {level}</b>
          <span className="small muted"><Zap size={14} /> {points} poin · {POINTS_PER_LEVEL - pointsInLevel} poin lagi ke level {level + 1}</span>
        </div>
      </div>
      <div className="xp-bar" role="progressbar" aria-label={`Poin menuju level ${level + 1}`} aria-valuenow={pointsInLevel} aria-valuemin={0} aria-valuemax={POINTS_PER_LEVEL}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${(pointsInLevel / POINTS_PER_LEVEL) * 100}%` }} transition={{ delay: 0.2, duration: 0.8, ease: 'easeOut' }} />
      </div>
      <span className="small muted">Jawaban benar = +{POINTS_PER_CORRECT} poin. Lagu yang sudah tamat tidak memberi poin lagi.</span>
    </div>
  )
}
