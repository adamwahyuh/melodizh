import { Bird, Heart, PartyPopper } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

// A friendly bird with a speech bubble. mood: 'idle' | 'happy' | 'sad'
const FACES = { idle: Bird, happy: PartyPopper, sad: Heart }

export default function Mascot({ message, mood = 'idle' }) {
  const Face = FACES[mood]
  return (
    <div className="mascot">
      <motion.span
        className={`mascot-face ${mood}`}
        key={mood}
        animate={mood === 'happy' ? { y: [0, -18, 0, -10, 0], rotate: [0, -10, 10, 0] } : mood === 'sad' ? { rotate: [0, -8, 8, -8, 0] } : { y: [0, -6, 0] }}
        transition={mood === 'idle' ? { repeat: Infinity, duration: 2.4, ease: 'easeInOut' } : { duration: 0.8 }}
        aria-hidden
      >
        <Face size={34} strokeWidth={2.2} />
      </motion.span>
      <AnimatePresence mode="wait">
        {message && (
          <motion.div
            key={message}
            className="bubble"
            initial={{ opacity: 0, scale: 0.6, x: -10 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
