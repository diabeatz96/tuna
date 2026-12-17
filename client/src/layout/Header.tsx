import logo from '@/assets/images/logo.svg'
import { useSlot } from '@/plugins'
import { Locks } from '@/features/room-menu/Locks'
import { RoomSheet } from '@/features/room-sheet/RoomSheet'
import { BRAND } from '@/lib/brand'
import { SideToggle } from './SideToggle'

// the bar over the video: the brand, then the room's locks, the plugins' items and the side panel's
// toggle; on a phone the people pill and the room sheet instead, which hold the same (the side panel
// is always open on an upright phone)
export function Header() {
  const items = useSlot('header.item')
  return (
    <div className="flex flex-1 flex-row items-center">
      <a
        href={BRAND.repoUrl}
        title="Github repository"
        target="_blank"
        rel="noreferrer"
        className="phone:ml-3 ml-5 flex w-[150px] flex-1 items-center justify-start"
      >
        <img src={logo} alt={BRAND.name} className="phone:h-6 phone:mr-2 mr-2.5 block h-7.5" />
        <span className="phone:text-[22px] text-[30px] leading-7.5 font-black">{BRAND.name}</span>
      </a>
      <ul className="phone:hidden mr-2.5 whitespace-nowrap">
        <Locks />
        {items.map(({ id, component: Item }) => (
          <Item key={id} />
        ))}
        <li className="mr-2.5 inline-block">
          <SideToggle />
        </li>
      </ul>
      <div className="phone:flex mr-2.5 hidden items-center">
        <RoomSheet items={items} pill />
        <span className="portrait:hidden ml-2">
          <SideToggle />
        </span>
      </div>
    </div>
  )
}
