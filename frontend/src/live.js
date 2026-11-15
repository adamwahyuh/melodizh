import { getToken } from './api'
import { API_BASE } from './config'

// ws(s)://…/api/live next to the API; in dev the Vite proxy forwards it (ws: true in vite.config.js)
const liveUrl = () =>
  (API_BASE.startsWith('http') ? API_BASE.replace(/^http/, 'ws') : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${API_BASE}`) + '/live'

// The live socket (backend LiveController). The token goes in the first message, not the URL (that would land in
// the server logs). Reconnects 3s after a drop; onOpen runs after every (re)connect, onMessage gets the `data`.
export function connectLive({ onOpen, onMessage, onStatus }) {
  let socket
  let retry
  let stopped = false
  const open = () => {
    socket = new WebSocket(liveUrl())
    socket.onopen = () => {
      socket.send(JSON.stringify({ token: getToken() }))
      onStatus?.(true)
      onOpen?.()
    }
    socket.onmessage = (e) => onMessage?.(JSON.parse(e.data).data)
    socket.onclose = () => {
      onStatus?.(false)
      if (!stopped) retry = setTimeout(open, 3000)
    }
  }
  open()
  return {
    send: (msg) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(msg)),
    close: () => { stopped = true; clearTimeout(retry); socket.close() },
  }
}
