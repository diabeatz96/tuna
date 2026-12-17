import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { useActions } from '@/state/actions'
import { selectMuted } from '@/state/app'
import { EMOTES } from '@/state/emotes'
import { useClient } from '@/state/provider'
import { SmileyStickerIcon } from '@phosphor-icons/react'
import { IconButton } from '@/components/IconButton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import './sprites.css'

// what a phone's reaction strip offers after the recently used emotes
const QUICK = ['flame', 'rofl', 'love', 'surprised', 'clap', 'cry', 'thumbs-up', 'party']
// a tap on a touch screen: a short buzz where the phone can (Android), nothing elsewhere
const buzz = () => navigator.vibrate?.(8)

// the emote bar in the room menu: recently used emotes and the picker; `quick`: a phone's strip,
// seven emotes a tap each (the recent ones, then favorites) and the picker, the width of the screen
export function Emotes({ quick = false }: { quick?: boolean }) {
  const client = useClient()
  const actions = useActions()
  const muted = useStore(client.store, selectMuted)
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('emote_recent') || '[]')
    } catch {
      return []
    }
  })
  const repeat = useRef(0)

  const pick = (emote: string) => {
    if (!recent.includes(emote)) {
      const next = [...recent.slice(-4), emote]
      setRecent(next)
      try {
        localStorage.setItem('emote_recent', JSON.stringify(next))
      } catch {}
    }
    actions.sendEmote(emote)
  }
  const stop = () => clearInterval(repeat.current)
  useEffect(() => stop, []) // the bar disappears when the member is muted, before any mouse-up
  // press and hold keeps sending, like the legacy client
  const start = (emote: string) => {
    actions.sendEmote(emote)
    stop()
    repeat.current = window.setInterval(() => actions.sendEmote(emote), 350)
  }

  if (muted) return null
  const picker = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="Emotes" data-testid={quick ? 'emotes-more' : 'emotes-open'}>
          <SmileyStickerIcon className="size-6" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="flex w-[220px] flex-wrap items-center justify-center"
        side="top"
        align="end"
        data-testid="emotes-menu"
      >
        {EMOTES.filter((e) => !recent.includes(e)).map((e) => (
          <DropdownMenuItem key={e} className="p-[5px]" aria-label={e} title={e} onSelect={() => pick(e)}>
            <div className={`emote ${e}`} data-emote={e} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  if (quick) {
    const strip = [...new Set([...recent.slice().reverse(), ...QUICK])].slice(0, 7)
    return (
      <div className="flex w-full items-center gap-1 px-2" data-testid="emote-strip">
        <ul className="flex min-w-0 flex-1 items-center justify-between overflow-x-auto [scrollbar-width:none]">
          {strip.map((e) => (
            <li key={e} className="shrink-0">
              {/* press and hold keeps sending; a tap is one */}
              <IconButton
                label={e}
                className="size-11 rounded-full active:scale-90 active:bg-background-secondary"
                onClick={(ev) => ev.detail === 0 && actions.sendEmote(e)}
                onPointerDown={(ev) => (ev.preventDefault(), buzz(), start(e))}
                onPointerUp={stop}
                onPointerLeave={stop}
                onPointerCancel={stop}
                onContextMenu={(ev) => ev.preventDefault()}
              >
                <span className={`emote ${e} size-7`} />
              </IconButton>
            </li>
          ))}
        </ul>
        {picker}
      </div>
    )
  }

  return (
    <div className="mr-2.5 self-center justify-self-end" onMouseLeave={stop} onMouseUp={stop}>
      <ul className="flex items-center justify-center">
        {recent.map((e) => (
          <li key={e} className="phone:hidden short:hidden mx-[5px] text-[24px]">
            <IconButton
              label={e}
              className={`emote ${e}`}
              onClick={(ev) => ev.detail === 0 && actions.sendEmote(e)}
              onMouseDown={(ev) => (ev.preventDefault(), start(e))}
            />
          </li>
        ))}
        <li className="mx-[5px] text-[24px]">{picker}</li>
      </ul>
    </div>
  )
}
