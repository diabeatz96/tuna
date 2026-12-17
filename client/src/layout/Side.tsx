import { useStore } from 'zustand'
import { useTranslation } from 'react-i18next'
import { SlidersHorizontalIcon } from '@phosphor-icons/react'
import { useApp } from '@/state/provider'
import { remember } from '@/state/storage'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Settings } from '@/features/settings/Settings'
import { useSlot } from '@/plugins'
import type { PluginTab } from '@/plugins/types'
import { EachHook } from '@/components/EachHook'

// after the plugins' tabs
const settingsTab: PluginTab = {
  id: 'settings',
  icon: SlidersHorizontalIcon,
  label: 'side.settings',
  component: Settings,
}
const always = () => true

const pillList =
  'phone:h-auto phone:items-center phone:gap-1.5 phone:overflow-x-auto phone:px-2 phone:py-1.5 phone:[scrollbar-width:none] short:h-auto short:items-center short:gap-1.5 short:overflow-x-auto short:px-2 short:py-1.5 short:[scrollbar-width:none]'
const pill =
  'phone:mr-0 phone:flex phone:shrink-0 phone:items-center phone:whitespace-nowrap phone:rounded-full phone:px-3.5 phone:py-2 phone:data-[state=active]:bg-style-primary/25 phone:data-[state=active]:text-white short:mr-0 short:flex short:shrink-0 short:items-center short:whitespace-nowrap short:rounded-full short:px-3 short:py-1.5 short:data-[state=active]:bg-style-primary/25 short:data-[state=active]:text-white'

export function Side() {
  const tabs = [...useSlot('side.tab'), settingsTab]
  return (
    <EachHook items={tabs} use={(tab) => tab.useVisible ?? always}>
      {(visible) => <Panel tabs={tabs.filter((_, i) => visible[i])} />}
    </EachHook>
  )
}

// the tabs available now
function Panel({ tabs }: { tabs: PluginTab[] }) {
  const { t } = useTranslation()
  const app = useApp()
  const wanted = useStore(app, (s) => s.tab)
  // a remembered tab that is not available now falls back to the first one
  const tab = tabs.some((x) => x.id === wanted) ? wanted : tabs[0].id
  const Page = tabs.find((x) => x.id === tab)!.component

  return (
    <Tabs value={tab} onValueChange={(id) => (app.setState({ tab: id }), remember('tab', id))} asChild>
      <aside
        className="tablet:w-full tablet:portrait:h-[60dvh] tablet:landscape:h-dvh phone:portrait:h-auto phone:portrait:min-h-0 phone:portrait:flex-1 short:h-dvh short:w-[min(340px,42vw)] short:border-l short:border-background-tertiary flex max-h-full w-side max-w-full shrink-0 flex-col bg-background-primary"
        data-testid="side"
      >
        {/* on a phone (upright, or on its side beside the video): pills in a row that scrolls
            sideways, a thumb's size each */}
        <TabsList data-testid="tabs" className={pillList}>
          {tabs.map(({ id, icon: Icon, label }) => (
            <TabsTrigger key={id} value={id} className={pill}>
              <Icon className="phone:size-4 phone:mr-1.5 short:size-4 short:mr-1.5 mr-1 inline size-2.5" />
              <span>{t(label)}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tab} className="flex max-h-full grow overflow-auto pt-[5px]">
          <Page />
        </TabsContent>
      </aside>
    </Tabs>
  )
}
