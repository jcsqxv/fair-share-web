import { memo } from 'react'
import { ChevronsLeftIcon, HouseIcon, PanelLeftIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'

import { useToDo } from '@/groups/useToDo'
import { Button } from '@/components/ui/button'
import { useSeen } from '@/tour/useSeen'
import { GroupLinks } from './GroupLinks'
import { marked } from './looks'
import { Count } from './Count'
import { describeNeeds } from './describeNeeds'

type GroupsPanelProps = {
  /** The open page's group. */
  groupId: string | undefined
  isOpen: boolean
}

/** Home and the groups. Apart, so that dragging an edge leaves it alone. */
export const GroupsPanel = memo(function GroupsPanel({
  groupId,
  isOpen,
}: GroupsPanelProps) {
  const { pathname } = useLocation()
  const needs = useToDo().data?.length ?? 0
  return (
    <>
      <div className={isOpen ? 'pt-3' : 'border-b py-2.5'}>
        <Link
          to="/"
          aria-current={pathname === '/' ? 'page' : undefined}
          data-tip={isOpen ? undefined : 'Home'}
          data-tip-side="right"
          className={`${marked} ${isOpen ? 'gap-3 px-4' : 'justify-center'}`}
        >
          <span className="relative flex size-7 shrink-0 items-center justify-center">
            <HouseIcon aria-hidden="true" className="size-5" />
            {!isOpen && <Count count={needs} isOnShape />}
          </span>
          {isOpen && <span className="mr-auto">Home</span>}
          {isOpen && <Count count={needs} />}
          <span className="sr-only">
            {!isOpen && 'Home'}
            {needs > 0 && `, ${describeNeeds(needs)}`}
          </span>
        </Link>
      </div>
      <GroupLinks groupId={groupId} look={isOpen ? 'open' : 'collapsed'} />
      {isOpen && <FirstTime />}
    </>
  )
})

/** Until the person has seen it. */
function FirstTime() {
  const { seen, see } = useSeen()
  if (!seen || seen.has('hint-sidebar')) return null
  const icon = 'mx-0.5 inline size-4 align-[-0.2em]'
  return (
    <section
      aria-label="About your groups"
      className="m-2.5 max-h-1/2 shrink-0 overflow-y-auto block-ink p-4 text-[0.9375rem] leading-snug"
    >
      <p className="mb-1.5 text-md leading-tight font-bold">
        Your groups, always at hand
      </p>
      <p className="mb-3">
        Make them small with{' '}
        <ChevronsLeftIcon role="img" aria-label="Collapse" className={icon} />{' '}
        below, or hide them with{' '}
        <PanelLeftIcon role="img" aria-label="Groups" className={icon} /> at the
        top. FairShare remembers it.
      </p>
      <Button
        variant="outline"
        className="min-h-11 border-current px-4 text-current hover:bg-background/10"
        onClick={({ currentTarget }) => {
          // The button that was pressed goes away.
          currentTarget
            .closest('nav')
            ?.querySelector<HTMLElement>(':scope a[href]')
            ?.focus()
          see('hint-sidebar')
        }}
      >
        Got it
      </Button>
    </section>
  )
}
