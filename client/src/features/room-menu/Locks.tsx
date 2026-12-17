import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import { selectIsAdmin } from '@m1k1o/neko'
import { useTranslation } from 'react-i18next'
import { EyeIcon, EyeSlashIcon, LockIcon, LockOpenIcon, MouseIcon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { useActions } from '@/state/actions'
import { isLocked, type LockResource } from '@/state/app'
import { useNeko } from '@/state/provider'
import { IconButton } from '@/components/IconButton'

// the room's switches, each in an <li>: the curtain (admins only: private mode in one tap, to type a
// login without everyone watching) and the control and login locks (admins toggle them, users only
// see their state). Icons in the header; `labeled`, rows with their words, for a phone's room sheet,
// where there is no tooltip
export function Locks({ labeled = false }: { labeled?: boolean }) {
  const { t } = useTranslation()
  const { client } = useNeko()
  const actions = useActions()
  const admin = useStore(client.store, selectIsAdmin)
  const settings = useStore(client.store, (s) => s.settings)

  const item = (
    label: string,
    icon: ReactNode,
    on: boolean,
    onClick: () => void,
    attrs: Record<string, unknown>,
    disabled = false,
  ) => (
    <li className={labeled ? 'w-full' : 'mr-2.5 inline-block'}>
      <IconButton
        variant={labeled ? 'plain' : 'header'}
        label={label}
        className={cn(
          on && 'text-style-error/50',
          labeled && 'min-h-12 w-full justify-start gap-3 rounded-xl px-2 text-left hover:bg-background-modifier-hover',
          labeled && on && 'text-style-error',
        )}
        aria-disabled={disabled}
        onClick={onClick}
        {...attrs}
      >
        {icon}
        {labeled && <span className="flex-1 text-text-normal">{label}</span>}
      </IconButton>
    </li>
  )

  const lock = (r: LockResource, icon: ReactNode) => {
    const locked = isLocked(r, settings)
    const tip = admin
      ? t(`locks.${r}.${locked ? 'unlock' : 'lock'}`)
      : t(`locks.${r}.${locked ? 'locked' : 'unlocked'}`)
    return item(
      tip,
      icon,
      locked,
      () => admin && actions.toggleLock(r),
      { 'data-testid': `lock-${r}`, 'data-locked': locked || undefined },
      !admin,
    )
  }

  const size = labeled ? 'size-5 shrink-0' : 'size-4'
  return (
    <>
      {admin &&
        item(
          t(settings.private_mode ? 'curtain.raise' : 'curtain.lower'),
          settings.private_mode ? <EyeSlashIcon className={size} /> : <EyeIcon className={size} />,
          settings.private_mode,
          () => actions.setRoom('private_mode', !settings.private_mode),
          { 'data-testid': 'curtain', 'data-down': settings.private_mode || undefined },
        )}
      {lock('control', <MouseIcon className={size} />)}
      {lock('login', isLocked('login', settings) ? <LockIcon className={size} /> : <LockOpenIcon className={size} />)}
    </>
  )
}
