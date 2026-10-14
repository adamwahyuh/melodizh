import confetti from 'canvas-confetti'
import { Circle, Diamond, Square, Triangle } from 'lucide-react'

const COLORS = ['#ff4d6d', '#ffb703', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607']

export function burst() {
  confetti({ particleCount: 70, spread: 75, origin: { y: 0.7 }, colors: COLORS, disableForReducedMotion: true })
}

export function celebrate() {
  const end = Date.now() + 1200
  ;(function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 }, colors: COLORS, disableForReducedMotion: true })
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, colors: COLORS, disableForReducedMotion: true })
    if (Date.now() < end) requestAnimationFrame(frame)
  })()
}

const pick = (list) => list[Math.floor(Math.random() * list.length)]
export const cheer = () => pick(['Hebat!', 'Keren banget!', 'Pintar!', 'Mantap!', 'Luar biasa!', 'Yeay, benar!'])
export const comfort = () => pick(['Hampir! Coba lagi nanti ya.', 'Tidak apa-apa, ayo belajar!', 'Semangat! Kamu pasti bisa.'])

// One cheerful color per card/option, cycling.
export const CARD_COLORS = ['pink', 'blue', 'yellow', 'green', 'purple', 'orange']
export const OPTION_STYLES = [
  { color: 'red', Shape: Triangle },
  { color: 'blue', Shape: Diamond },
  { color: 'yellow', Shape: Circle },
  { color: 'green', Shape: Square },
]
