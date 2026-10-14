// Decorative background: music notes and shapes drifting upward (pure CSS animation).
const ITEMS = ['🎵', '🎶', '⭐', '🎈', '🎵', '☁️', '🎶', '✨', '🎵', '🌈']

export default function FloatingNotes() {
  return (
    <div className="floating" aria-hidden>
      {ITEMS.map((item, i) => (
        <span key={i} style={{ left: `${(i * 97) % 100}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${16 + (i % 4) * 4}s`, fontSize: `${1.4 + (i % 3) * 0.7}rem` }}>
          {item}
        </span>
      ))}
    </div>
  )
}
