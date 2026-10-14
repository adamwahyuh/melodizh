import { Music } from 'lucide-react'

export default function Loading({ text = 'Memuat...' }) {
  return (
    <p className="loading" role="status">
      <span className="loading-icon" aria-hidden><Music size={40} /></span>
      {text}
    </p>
  )
}
