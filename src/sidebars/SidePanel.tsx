import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { RecentActivity } from './RecentActivity'
import { useSidebars } from './sidebars'
import { WhoOwesWhom } from './WhoOwesWhom'

const choices = [
  { value: 'activity', label: 'Activity' },
  { value: 'balances', label: 'Balances' },
] as const

/** What the right sidebar holds. Its code comes once it is opened. */
export function SidePanel({ groupId }: { groupId: string }) {
  const { shows, show } = useSidebars()
  return (
    <div className="flex h-full flex-col">
      <h2 className="shrink-0 border-b px-2 py-1.5 tracking-normal">
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger className="flex min-h-11 cursor-pointer items-center gap-2 px-2.5 text-lg hover:bg-muted data-[state=open]:bg-muted">
            {choices.find(({ value }) => value === shows)!.label}
            <ChevronDownIcon aria-hidden="true" className="size-4.5" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              sideOffset={4}
              className="z-50 w-60 max-w-[calc(100vw-2rem)] border bg-popover py-1 text-popover-foreground"
            >
              <DropdownMenu.RadioGroup
                value={shows}
                onValueChange={(value) => show(value as typeof shows)}
              >
                {choices.map(({ value, label }) => (
                  <DropdownMenu.RadioItem
                    key={value}
                    value={value}
                    className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 font-medium outline-none data-[highlighted]:bg-settled data-[state=checked]:font-bold"
                  >
                    {label}
                    <DropdownMenu.ItemIndicator>
                      <CheckIcon aria-hidden="true" className="size-4.5" />
                    </DropdownMenu.ItemIndicator>
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </h2>
      {/* Reached with the keyboard, as rows without a link are no stop. */}
      <div
        key={`${groupId} ${shows}`}
        role="region"
        aria-label={shows === 'activity' ? 'Activity' : 'Balances'}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain -outline-offset-3 [scrollbar-width:thin]"
      >
        {shows === 'activity' ? (
          <RecentActivity groupId={groupId} />
        ) : (
          <WhoOwesWhom groupId={groupId} />
        )}
      </div>
    </div>
  )
}
