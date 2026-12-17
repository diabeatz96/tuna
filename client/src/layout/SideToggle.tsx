import { useState } from 'react'
import { useStore } from 'zustand'
import { ListIcon } from '@phosphor-icons/react'
import { useApp } from '@/state/provider'
import { remember } from '@/state/storage'
import { IconButton } from '@/components/IconButton'
import { useSlot } from '@/plugins'
import { EachHook } from '@/components/EachHook'

const zero = () => 0

// the side panel's toggle (in the header; in the room bar of a phone on its side), with a badge when
// what the panel's tabs have to show changed while it was closed
export function SideToggle() {
  const side = useStore(useApp(), (s) => s.side)
  const tabs = useSlot('side.tab')
  return (
    <EachHook items={tabs} use={(tab) => tab.useBadge ?? zero}>
      {(counts) => <Toggle side={side} unread={counts.reduce((n, c) => n + c, 0)} />}
    </EachHook>
  )
}

function Toggle({ side, unread }: { side: boolean; unread: number }) {
  const app = useApp()
  const [read, setRead] = useState(unread)
  return (
    <span className="inline-block">
      {!side && read !== unread && (
        <span className="pointer-events-none absolute h-5 w-5 animate-badge rounded-full bg-[red] text-center text-[1.25em] leading-5 font-bold">
          &bull;
        </span>
      )}
      <IconButton
        variant="header"
        label="Toggle side panel"
        className="bg-background-primary"
        data-testid="side-toggle"
        aria-expanded={side}
        onClick={() => {
          app.setState({ side: !side })
          remember('side', !side)
          setRead(unread)
          // where the panel goes under the video (tablet), show it once it is there; only when opened
          // by hand, so a page loaded with the panel open still starts at the video
          if (!side)
            requestAnimationFrame(() =>
              document.querySelector('aside')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
            )
        }}
      >
        <ListIcon className="size-4" />
      </IconButton>
    </span>
  )
}
