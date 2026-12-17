import { useEffect, useState, type RefObject } from 'react'
import { useClient } from '@/state/provider'

// the screen's orientation lock, where the browser has one (Android Chrome, in fullscreen)
const orientation = () =>
  (typeof screen !== 'undefined' ? screen.orientation : undefined) as
    (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined

// fullscreen on `target`; while fullscreen the keyboard lock lets Esc/Alt+Tab etc. reach the remote,
// and a touch screen held upright turns to landscape (the picture is wider than it is tall)
export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const client = useClient()
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const onFs = () => {
      const fs = !!document.fullscreenElement
      setFullscreen(fs)
      const kb = (navigator as any).keyboard
      fs ? kb?.lock?.().catch(() => {}) : kb?.unlock?.()
      if (!fs) orientation()?.unlock?.()
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])
  const request = () => {
    const turn = client.isTouchDevice && matchMedia('(orientation: portrait)').matches
    // iOS only allows fullscreen on the video element itself
    if (target.current?.requestFullscreen)
      target.current
        .requestFullscreen()
        .then(() => (turn ? orientation()?.lock?.('landscape') : undefined))
        .catch(() => {})
    else (client.transport.element as any)?.webkitEnterFullscreen?.()
  }
  return { fullscreen, request }
}
