import { Cloud, Heart, Music, Music2, Sparkles, Star } from 'lucide-react'

// Decorative background: music notes and shapes drifting upward (pure CSS animation).
const ITEMS = [Music, Music2, Star, Heart, Music, Cloud, Music2, Sparkles, Music, Star]
const COLORS = ['#7c5cff', '#2fa8f0', '#ffb020', '#e0457b', '#22b573']

export default function FloatingNotes() {
  return (
    <div className="floating" aria-hidden>
      {ITEMS.map((Icon, i) => (
        <span key={i} style={{ left: `${(i * 97) % 100}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${16 + (i % 4) * 4}s`, color: COLORS[i % COLORS.length] }}>
          <Icon size={22 + (i % 3) * 11} />
        </span>
      ))}
    </div>
  )
}
