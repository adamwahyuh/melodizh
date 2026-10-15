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

export const YT_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 }

// Returns [containerRef, player]; player is null until the video is ready.
// `playerVars` is read once per video (it isn't a dependency, so callers can pass a literal).
export function useYouTube(videoId, onStateChange, playerVars) {
  const containerRef = useRef(null)
  const onStateRef = useRef(onStateChange)
  const varsRef = useRef(playerVars)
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
        // captions off: they'd show the answer to the blank
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3, ...varsRef.current },
        events: {
          onReady: () => !cancelled && setPlayer(instance),
          // undocumented but widely used: unload captions again whenever YT loads them (e.g. the viewer's "always show captions" setting)
          onApiChange: () => { instance.unloadModule?.('captions'); instance.unloadModule?.('cc') },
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
