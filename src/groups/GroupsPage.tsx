import { useRef } from 'react'
import { Link, Navigate } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { ShowMore } from '@/components/ShowMore'
import { Slides } from '@/components/Slides'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { PendingJoinRequests } from '@/invites/PendingJoinRequests'
import { ListTools } from '@/lists/ListTools'
import { useChoices } from '@/lists/useChoices'
import { useKept } from '@/lists/useKept'
import { useMost } from '@/lists/useMost'
import { describeFound, LONG } from '@/lists/words'
import { useOpensTour } from '@/tour/useNeedsTour'
import { GroupRow, GroupTiles } from './GroupTile'
import { ToDoList } from './ToDoList'
import { useGroupRoom } from './useGroupRoom'
import { useGroups } from './useGroups'
import { useToDo } from './useToDo'

const MOST_BLOCKS = 4
const STEP = 6

const filters = [
  {
    name: 'show',
    label: 'Show',
    options: [
      { value: '', label: 'All' },
      { value: 'owed', label: 'You are owed' },
      { value: 'owe', label: 'You owe' },
      { value: 'square', label: 'Square' },
      { value: 'archived', label: 'Archived' },
    ],
  },
  {
    name: 'sort',
    label: 'Order',
    options: [
      { value: '', label: 'Latest activity' },
      { value: 'name', label: 'Name' },
    ],
  },
]

/** Home: what needs the person, then their groups. */
export function GroupsPage() {
  usePageTitle('Home')
  const name = useAccount().data?.displayName.trim().split(/\s+/)[0]
  const groups = useGroups()
  const places = useGroupRoom()
  const toDo = useToDo()
  const opensTour = useOpensTour()
  const heading = useRef<HTMLHeadingElement>(null)
  const { query, values, all: chosen, tools } = useChoices(filters)
  const [most, setMost] = useMost(STEP, chosen)
  // Asked for only when there is a search box to clear it with.
  const search = useGroups((groups.data?.length ?? 0) >= LONG ? query : '')
  const found = useKept(search.data)

  if (groups.isLoadingError) {
    return (
      <ErrorState
        error={groups.error}
        what="your groups"
        onRetry={() => void groups.refetch()}
      />
    )
  }

  const hasTools = groups.data !== undefined && groups.data.length >= LONG
  const isOn = hasTools && (query !== '' || tools.count > 0)
  const show = hasTools ? values.show : ''
  const all = (hasTools ? (found ?? []) : (groups.data ?? []))
    .filter(
      ({ status, yourBalance }) =>
        !show ||
        (show === 'archived'
          ? status === 'ARCHIVED'
          : status === 'ACTIVE' &&
            (show === 'owed'
              ? yourBalance > 0
              : show === 'owe'
                ? yourBalance < 0
                : yourBalance === 0)),
    )
    .toSorted((a, b) =>
      hasTools && values.sort === 'name' ? a.name.localeCompare(b.name) : 0,
    )
  const active = all.filter(({ status }) => status === 'ACTIVE')
  const unsettled = active.filter(({ yourBalance }) => yourBalance !== 0)
  const rows = [
    ...unsettled.slice(MOST_BLOCKS),
    ...active.filter(({ yourBalance }) => yourBalance === 0),
    ...all.filter(({ status }) => status === 'ARCHIVED'),
  ]
  const shown = rows.slice(0, most)
  const isFirst = groups.data?.length === 0
  // Before anything shows that the tour would then take away.
  if (isFirst && opensTour === undefined)
    return <Loading label="Loading your groups…" />
  if (isFirst && opensTour) return <Navigate to="/tour" />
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
          <ErrorReference error={toDo.error} />
        </Notice>
      )}
      <ToDoList items={toDo.data ?? []} />
      {isFirst ? (
        <FirstGroup />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-6.5 pb-2 md:px-10">
          <div>
            <h2
              ref={heading}
              tabIndex={-1}
              className="text-2xl leading-tight outline-none md:text-[1.75rem]"
            >
              Your groups
            </h2>
            {places && (places.isNear || places.isFull) && (
              <p className="text-muted-foreground">
                You’re in {places.count} of {places.limit} groups
              </p>
            )}
          </div>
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
      {hasTools && (
        <div className="px-5 pt-1.5 md:px-10">
          <ListTools
            label="Search groups or people"
            {...tools}
            found={
              search.isPlaceholderData
                ? 'Searching…'
                : search.data &&
                  describeFound(all.length, ['group', 'groups'], query)
            }
          />
          {search.isError && !search.data && (
            <Notice
              role="alert"
              tone="problem"
              className="mb-3 md:px-5"
              action={
                <Button variant="outline" onClick={() => void search.refetch()}>
                  Try again
                </Button>
              }
            >
              That didn’t work, so these are the groups from before.
              <ErrorReference error={search.error} />
            </Notice>
          )}
        </div>
      )}
      {groups.isPending && <Loading label="Loading your groups…" />}
      {unsettled.length > 0 && (
        <GroupTiles groups={unsettled.slice(0, MOST_BLOCKS)} />
      )}
      <div className="px-5 pt-7.5 pb-12 md:px-10">
        <ul className="border-b empty:hidden">
          {/* The filters are about groups the person is in. */}
          {!isOn && (
            <PendingJoinRequests
              // The row that had the button is gone.
              onWithdrawn={() => heading.current?.focus()}
            />
          )}
          {shown.map((group) => (
            <Slides key={group.id}>
              <GroupRow group={group} />
            </Slides>
          ))}
        </ul>
        <ShowMore
          shown={shown.length}
          total={rows.length}
          first={STEP}
          onMore={() => setMost(most + STEP)}
          onLess={() => setMost(STEP)}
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-9 px-5 pt-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:px-10 md:pt-7.5">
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
          <p className="mt-2.5 mb-6 text-md">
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
        <p className="mt-2.5 mb-5 text-md">
          Paste it here. You’re in straight away, or once an admin says yes.
        </p>
        <Button asChild size="lg" variant="outline">
          <Link to="/join">Join a group</Link>
        </Button>
      </section>
    </div>
  )
}
