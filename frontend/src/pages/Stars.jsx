import { Star } from 'lucide-react'
import { motion } from 'motion/react'

export default function Stars({ count, size = '', animate = false }) {
  return (
    <span className={`stars ${size}`} aria-label={`${count} dari 3 bintang`}>
      {[1, 2, 3].map((i) => (
        <motion.span
          key={i}
          className={i <= count ? 'on' : 'off'}
          initial={animate ? { scale: 0, rotate: -180 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 12, delay: animate ? 0.3 + i * 0.25 : 0 }}
        >
          <Star fill="currentColor" strokeWidth={1.5} />
        </motion.span>
      ))}
    </span>
  )
}
