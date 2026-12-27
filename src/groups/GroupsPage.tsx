import { useRef, useState } from 'react'
import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { ShowMore } from '@/components/ShowMore'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { PendingJoinRequests } from '@/invites/PendingJoinRequests'
import { GroupRow, GroupTiles } from './GroupTile'
import { ToDoList } from './ToDoList'
import { useGroups } from './useGroups'
import { useToDo } from './useToDo'

const MOST_BLOCKS = 8
const STEP = 12

/** Home: what needs the person, then their groups. */
export function GroupsPage() {
  usePageTitle('Home')
  const name = useAccount().data?.displayName.trim().split(/\s+/)[0]
  const groups = useGroups()
  const toDo = useToDo()
  const heading = useRef<HTMLHeadingElement>(null)
  const [most, setMost] = useState(STEP)

  if (groups.isLoadingError) {
    return (
      <ErrorState
        error={groups.error}
        what="your groups"
        onRetry={() => void groups.refetch()}
      />
    )
  }

  const all = groups.data ?? []
  const active = all.filter(({ status }) => status === 'ACTIVE')
  const unsettled = active.filter(({ yourBalance }) => yourBalance !== 0)
  const rows = [
    ...unsettled.slice(MOST_BLOCKS),
    ...active.filter(({ yourBalance }) => yourBalance === 0),
    ...all.filter(({ status }) => status === 'ARCHIVED'),
  ]
  const shown = rows.slice(0, most)
  const isFirst = groups.data?.length === 0
  return (
    <>
      <PageTitle
        actions={
          !isFirst &&
          toDo.data && (
            <p className="md:pt-3">{describeCount(toDo.data.length)}</p>
          )
        }
      >
        {name ? `Hello, ${name}` : 'Hello'}
      </PageTitle>
      {toDo.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          action={
            <Button variant="outline" onClick={() => void toDo.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load what needs you.
        </Notice>
      )}
      <ToDoList items={toDo.data ?? []} />
      {isFirst ? (
        <FirstGroup />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-6.5 pb-2 md:px-10">
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-2xl leading-tight outline-none md:text-[1.75rem]"
          >
            Your groups
          </h2>
          <div className="flex gap-2">
            <Button asChild>
              <Link to="/groups/new" aria-label="New group">
                New
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/join" aria-label="Join a group">
                Join
              </Link>
            </Button>
          </div>
        </div>
      )}
      {groups.isPending && <Loading label="Loading your groups…" />}
      {unsettled.length > 0 && (
        <GroupTiles groups={unsettled.slice(0, MOST_BLOCKS)} />
      )}
      <div className="px-5 pt-7.5 pb-12 md:px-10">
        <ul className="border-b empty:hidden">
          <PendingJoinRequests
            // The row that had the button is gone.
            onWithdrawn={() => heading.current?.focus()}
          />
          {shown.map((group) => (
            <GroupRow key={group.id} group={group} />
          ))}
        </ul>
        <ShowMore
          shown={shown.length}
          total={rows.length}
          onMore={() => setMost(most + STEP)}
        />
      </div>
    </>
  )
}

const describeCount = (count: number) =>
  count === 0
    ? 'Nothing needs you'
    : count === 1
      ? '1 needs you'
      : `${count} need you`

function FirstGroup() {
  return (
    <div className="grid gap-x-14 gap-y-9 px-5 pt-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:px-10 md:pt-7.5">
      <section className="relative overflow-hidden block-you p-7 pb-9">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="absolute right-0 bottom-0 h-[72%] fill-you-shape"
        >
          <path d="M0 100A100 100 0 0 1 100 0V100Z" />
        </svg>
        <div className="relative">
          <h2 className="text-2xl leading-tight md:text-[1.75rem]">
            Make your first group
          </h2>
          <p className="mt-2.5 mb-6 text-[1.0625rem]">
            A flat, a trip, a Friday lunch. Anything you pay for together.
          </p>
          <Button asChild size="lg">
            <Link to="/groups/new">New group</Link>
          </Button>
        </div>
      </section>
      <section>
        <h2 className="text-2xl leading-tight md:text-[1.75rem]">
          Got an invite link?
        </h2>
        <p className="mt-2.5 mb-5 text-[1.0625rem]">
          Paste it here. You’re in straight away, or once an admin says yes.
        </p>
        <Button asChild size="lg" variant="outline">
          <Link to="/join">Join a group</Link>
        </Button>
      </section>
    </div>
  )
}
