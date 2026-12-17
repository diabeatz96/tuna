import { useEffect, useState } from 'react'

// the layout's media queries, for what CSS alone cannot change (index.css has the same as the
// phone, portrait and short variants)
export const PHONE_PORTRAIT = '(max-width: 768px) and (orientation: portrait)'
export const SHORT = '(orientation: landscape) and (max-height: 500px)'

// whether a media query matches, following it as the phone turns or the window resizes
export function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(query)
    const change = () => setOn(m.matches)
    m.addEventListener?.('change', change)
    return () => m.removeEventListener?.('change', change)
  }, [query])
  return on
}
