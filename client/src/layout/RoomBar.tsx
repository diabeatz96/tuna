import { Members } from '@/features/members/Members'
import { RoomMenu } from '@/features/room-menu/RoomMenu'
import { RoomSheet } from '@/features/room-sheet/RoomSheet'
import { Controls } from '@/features/controls/Controls'
import { Emotes } from '@/features/emotes/Emotes'
import { useSlot } from '@/plugins'
import { SideToggle } from './SideToggle'

// the bar under the video: the members, then the room menu, the controls and the emotes in three
// columns (a grid, so the columns stay when the emotes are hidden). On an upright phone: the controls
// alone in one row, every button a 44px target, and a strip of reactions a tap each under them (who
// is here, the room menu and the language are in the header's room sheet). On a phone on its side:
// one slim row without the members, which also holds the side panel's toggle and the room sheet, as
// the header is gone to give the video the height
export function RoomBar() {
  // the plugins' items, next to the controls (the room's play / pause)
  const items = useSlot('room.item')
  const headerItems = useSlot('header.item')
  return (
    <div
      className="phone:h-auto phone:pb-1 short:h-auto short:py-1 phone:[&_button]:min-h-11 phone:[&_button]:min-w-11 flex h-controls max-w-full shrink-0 flex-col bg-background-tertiary"
      data-testid="room-bar"
    >
      <div className="short:hidden phone:hidden flex flex-1">
        <Members />
      </div>
      <div className="phone:flex phone:items-center phone:justify-center short:flex short:items-center short:justify-between grid max-w-full flex-1 grid-cols-3">
        <div className="phone:hidden short:hidden flex">
          <RoomMenu />
        </div>
        <div className="flex items-center justify-center">
          <Controls />
          {items.map(({ id, component: Item }) => (
            <Item key={id} />
          ))}
        </div>
        {/* a small phone on its side is both: short wins (index.css orders it last) */}
        <div className="phone:hidden short:flex flex items-center justify-self-end">
          <Emotes />
          <span className="short:flex mr-2.5 hidden items-center gap-2">
            <SideToggle />
            <RoomSheet items={headerItems} />
          </span>
        </div>
      </div>
      <div className="phone:flex short:hidden hidden">
        <Emotes quick />
      </div>
    </div>
  )
}
