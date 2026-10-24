import { useSyncExternalStore } from 'react'

// Re-renders when ThemeSwitch (or index.html) changes <html data-theme>.
const subscribe = (onChange) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
const useTheme = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme)

// Each mascot slot is named after its light file (public/images/mascots/light); the dark set is the Halloween one.
const DARK = { main: 'main', biru: 'blue', guru: 'owl', burger: 'witch', dinosaurus: 'spooky', jeruk: 'rip' }

export default function MascotArt({ name = 'main', className = '', alt = '' }) {
  const dark = useTheme() === 'dark'
  return <img className={`mascot-art ${className}`} src={`/images/mascots/${dark ? `dark/${DARK[name]}` : `light/${name}`}.png`} alt={alt} aria-hidden={!alt} draggable={false} />
}
