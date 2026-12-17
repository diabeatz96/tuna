import { useStore } from 'zustand'
import { IconContext } from '@phosphor-icons/react'
import { useShallow } from 'zustand/react/shallow'
import { useTranslation } from 'react-i18next'
import { useNeko } from '@/state/provider'
import { useSlot } from '@/plugins'
import { WebRTCTransport } from '@m1k1o/neko'
import { cn } from '@/lib/utils'
import { PHONE_PORTRAIT, useMedia } from '@/lib/useMedia'
import logo from '@/assets/images/logo.svg'
import { Dialog } from '@/components/Dialog'
import { Toaster } from '@/components/ui/sonner'
import { Header } from '@/layout/Header'
import { Side } from '@/layout/Side'
import { RoomBar } from '@/layout/RoomBar'
import { Stage } from '@/features/video/Stage'
import { MemberMenu } from '@/features/members/MemberMenu'
import { Connect } from '@/features/connect/Connect'
import { About } from '@/features/about/About'
import { BRAND } from '@/lib/brand'

const params = new URL(location.href).searchParams
const cast = !!params.get('cast')
const videoOnly = cast || !!params.get('embed')

export function App() {
  const { t } = useTranslation()
  const { client, app } = useNeko()
  const connected = useStore(client.store, (s) => s.connection.status === 'connected')
  const { side, about } = useStore(
    app,
    useShallow((s) => ({ side: s.side, about: s.about })),
  )
  const memberMenu = useSlot('member.menu')
  const overlays = useSlot('video.overlay')
  // an upright phone is chat-first: the side panel is always open under the video
  const upright = useMedia(PHONE_PORTRAIT)

  if (!WebRTCTransport.supported()) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-[320px] rounded-[5px] bg-background-secondary p-2.5">
          <div className="flex w-full items-center justify-center">
            <img src={logo} alt={BRAND.name} className="mr-2.5 h-[90px]" />
            <span className="text-[30px] leading-14 font-black">{BRAND.name}</span>
          </div>
          <div className="flex flex-col">
            <span className="block text-center leading-7.5 uppercase">{t('unsupported')}</span>
          </div>
        </div>
      </div>
    )
  }

  const expanded = !videoOnly && (side || upright)
  return (
    // every icon filled, as in the v2 client (phosphor defaults to the outline `regular` weight)
    <IconContext.Provider value={{ weight: 'fill' }}>
      {/* dvh, not vh: a phone's browser bars come and go and the on-screen keyboard resizes it.
          A phone upright is one screen without scrolling: the header, the video at 16:9 and the
          room bar, then the side panel takes what is left. A phone on its side is one screen too,
          without the header: the video and the room bar, and the side panel beside them */}
      <div
        id="neko"
        className={cn(
          'tablet:relative tablet:max-h-none tablet:flex-col short:absolute short:max-h-dvh short:flex-row short:overflow-hidden absolute inset-0 flex max-h-dvh max-w-[100vw]',
          expanded && 'phone:portrait:h-dvh phone:portrait:overflow-hidden',
        )}
      >
        <main
          className={cn(
            'phone:min-w-0 short:min-w-0 short:h-dvh flex min-w-[360px] max-w-full grow flex-col overflow-auto',
            expanded
              ? 'tablet:portrait:h-[40dvh] tablet:landscape:h-dvh phone:portrait:h-auto phone:portrait:shrink-0 phone:portrait:grow-0'
              : 'tablet:h-dvh',
          )}
        >
          {!videoOnly && (
            <div className="short:hidden flex h-menu shrink-0 bg-background-tertiary" data-testid="header">
              <Header />
            </div>
          )}
          {/* .video-container: index.html sizes it before the app renders (iOS) */}
          <div
            className={cn(
              'video-container flex max-w-full grow bg-black/40',
              expanded && 'phone:portrait:aspect-video phone:portrait:h-auto phone:portrait:grow-0',
            )}
          >
            <Stage hideControls={cast} extraControls={videoOnly} overlays={overlays} />
          </div>
          {!videoOnly && <RoomBar />}
        </main>
        {!videoOnly && <MemberMenu items={memberMenu} />}
        {expanded && <Side />}
        {!connected && <Connect />}
        {!videoOnly && <Toaster />}
        {about && <About />}
        <Dialog />
      </div>
    </IconContext.Provider>
  )
}
