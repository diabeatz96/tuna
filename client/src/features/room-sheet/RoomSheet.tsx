import { useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { selectSession } from '@m1k1o/neko'
import { useTranslation } from 'react-i18next'
import {
  CaretRightIcon,
  CatIcon,
  CrownIcon,
  DotsThreeOutlineIcon,
  GlobeIcon,
  QuestionIcon,
  ShieldIcon,
  SlidersHorizontalIcon,
} from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { langs, setLang, type Lang } from '@/i18n'
import { useActions } from '@/state/actions'
import { useNeko } from '@/state/provider'
import { setSetting } from '@/state/settings'
import { remember } from '@/state/storage'
import { Avatar } from '@/components/Avatar'
import { IconButton } from '@/components/IconButton'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import type { PluginTopBarItem } from '@/plugins/types'
import { dot, presence } from '@/features/members/presence'
import { Locks } from '@/features/room-menu/Locks'
import { BRAND } from '@/lib/brand'

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="mb-1.5 px-2 text-[12px] font-bold tracking-wide text-text-muted uppercase">{label}</h3>
      {children}
    </section>
  )
}

const row =
  'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left hover:bg-background-modifier-hover focus-visible:outline-2 focus-visible:outline-style-primary'

// A phone's room menu, a bottom sheet: who is here (a tap opens their menu), the room's locks and
// the header's plugin items, then Tuna, the language, the settings and about. What a desktop keeps
// in the header and the room bar. `pill` adds the people pill (a few avatars and the count) as a
// second way in, for the header.
export function RoomSheet({ items, pill = false }: { items: readonly PluginTopBarItem[]; pill?: boolean }) {
  const { t, i18n } = useTranslation()
  const neko = useNeko()
  const { client, app } = neko
  const actions = useActions()
  const [open, setOpen] = useState(false)
  const { me, hostId, sessions, sessionId } = useStore(
    client.store,
    useShallow((s) => ({
      me: selectSession(s),
      hostId: s.control.host_id,
      sessions: s.sessions,
      sessionId: s.session_id,
    })),
  )
  const mascot = useStore(app, (s) => s.settings.show_mascot)
  const here = [
    ...(me ? [me] : []),
    ...Object.values(sessions).filter((m) => m.id !== sessionId && m.state.is_connected),
  ]
  const close = () => setOpen(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {pill && (
        <button
          type="button"
          className="mr-2 flex h-8 cursor-pointer items-center rounded-full bg-background-primary py-0.5 pr-2.5 pl-1 focus-visible:outline-2 focus-visible:outline-style-primary"
          aria-label={t('sheet.people', { count: here.length })}
          data-testid="people-open"
          onClick={() => setOpen(true)}
        >
          <span className="flex">
            {here.slice(0, 3).map((m, i) => (
              <span key={m.id} className={cn('rounded-full ring-2 ring-background-primary', i > 0 && '-ml-2')}>
                <Avatar seed={m.profile.name} avatar={m.profile.avatar} size={24} />
              </span>
            ))}
          </span>
          <span className="ml-1.5 text-[13px] font-bold">{here.length}</span>
        </button>
      )}
      <IconButton
        variant="header"
        label={t('sheet.more')}
        className="bg-background-primary"
        data-testid="sheet-open"
        onClick={() => setOpen(true)}
      >
        <DotsThreeOutlineIcon className="size-4" />
      </IconButton>
      <SheetContent onPulled={close} aria-describedby={undefined} data-testid="room-sheet">
        <SheetTitle className="px-5 pb-3 text-[18px] font-bold">{BRAND.name}</SheetTitle>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-3">
          <Section label={t('sheet.people', { count: here.length })}>
            <ul>
              {here.map((m) => {
                const self = m.id === sessionId
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      className={cn(row, self && 'cursor-default hover:bg-transparent')}
                      disabled={self}
                      data-testid="sheet-member"
                      onClick={(e) => {
                        close()
                        actions.openMenu(e, m.id)
                      }}
                    >
                      <span className="relative shrink-0">
                        <Avatar seed={m.profile.name} avatar={m.profile.avatar} size={36} />
                        <span className={dot(m.state.is_watching)} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {m.profile.name}
                          {self && <span className="font-normal text-text-muted"> ({t('you')})</span>}
                        </span>
                        <span className="block truncate text-[12px] text-text-muted">{presence(m)}</span>
                      </span>
                      {m.id === hostId && <CrownIcon className="size-5 shrink-0 text-style-primary" />}
                      {m.profile.is_admin && <ShieldIcon className="size-4 shrink-0 text-style-primary" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Section>
          <Section label={t('sheet.room')}>
            <ul>
              <Locks labeled />
            </ul>
            {/* the plugins' header items (the file transfer's lock): their own icons */}
            <ul className="mt-1 flex flex-wrap items-center gap-2 px-2 empty:hidden [&_button]:size-11 [&>li]:mr-0">
              {items.map(({ id, component: Item }) => (
                <Item key={id} />
              ))}
            </ul>
          </Section>
          <Section label={t('sheet.more')}>
            <label className={row}>
              <CatIcon className="size-5 shrink-0" />
              <span className="flex-1">{t('setting.show_mascot')}</span>
              <input
                type="checkbox"
                className="size-5 cursor-pointer accent-style-primary"
                checked={mascot}
                onChange={(e) => setSetting(neko, 'show_mascot', e.target.checked)}
              />
            </label>
            <label className={row}>
              <GlobeIcon className="size-5 shrink-0" />
              <span className="flex-1">{t('sheet.language')}</span>
              <select
                className="h-8 cursor-pointer rounded-md border border-background-accent bg-background-tertiary px-2 text-white"
                value={i18n.language}
                onChange={(e) => setLang(e.target.value as Lang)}
                aria-label={t('sheet.language')}
              >
                {langs.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={row}
              onClick={() => {
                close()
                app.setState({ side: true, tab: 'settings' })
                remember('tab', 'settings')
              }}
            >
              <SlidersHorizontalIcon className="size-5 shrink-0" />
              <span className="flex-1">{t('side.settings')}</span>
              <CaretRightIcon className="size-4 text-text-muted" />
            </button>
            <button
              type="button"
              className={row}
              onClick={() => {
                close()
                app.setState({ about: true })
              }}
            >
              <QuestionIcon className="size-5 shrink-0" />
              <span className="flex-1">{`About ${BRAND.name}`}</span>
              <CaretRightIcon className="size-4 text-text-muted" />
            </button>
          </Section>
        </div>
      </SheetContent>
    </Sheet>
  )
}
