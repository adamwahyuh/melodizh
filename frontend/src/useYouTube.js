import { useEffect, useRef, useState } from 'react'

let apiPromise
function loadYouTubeApi() {
  apiPromise ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT)
    window.onYouTubeIframeAPIReady = () => resolve(window.YT)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.append(script)
  })
  return apiPromise
}

export const YT_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2 }

// Returns [containerRef, player]; player is null until the video is ready.
export function useYouTube(videoId, onStateChange) {
  const containerRef = useRef(null)
  const onStateRef = useRef(onStateChange)
  const [player, setPlayer] = useState(null)

  useEffect(() => {
    onStateRef.current = onStateChange
  })

  useEffect(() => {
    if (!videoId) return
    let cancelled = false
    let instance
    // YT replaces its host element with an iframe, so give it a node React doesn't own
    const host = document.createElement('div')
    containerRef.current.append(host)
    loadYouTubeApi().then((YT) => {
      if (cancelled) return
      instance = new YT.Player(host, {
        videoId,
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: () => !cancelled && setPlayer(instance),
          onStateChange: (e) => onStateRef.current?.(e.data),
        },
      })
    })
    return () => {
      cancelled = true
      instance?.destroy()
      host.remove()
      setPlayer(null)
    }
  }, [videoId])

  return [containerRef, player]
}
