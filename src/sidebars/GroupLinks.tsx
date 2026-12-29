import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'

import type { components } from '@/api/schema'
import { ErrorReference } from '@/components/ErrorReference'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { groupAvatar, useGroupShapes } from '@/groups/groupAvatar'
import { useGroups } from '@/groups/useGroups'
import { useToDo } from '@/groups/useToDo'
import { SearchBox } from '@/lists/SearchBox'
import { hasWords } from '@/lists/words'
import { decimalsOf, decimalsVersion, onDecimalsChange } from '@/money/decimals'
import { heard } from '@/money/heard'
import { spoken, useHidden } from '@/money/hidden'
import { formatAmount, formatMoney } from '@/money/money'
import { useCurrencies } from '@/money/useCurrencies'
import { Count } from './Count'
import { describeNeeds } from './describeNeeds'
import { marked } from './looks'

type Group = components['schemas']['GroupSummaryDTO']

/** The groups can be searched from this many on. */
const LONG = 10

type GroupLinksProps = {
  /** The open page's group. */
  groupId: string | undefined
  /** In a sidebar, or on a phone, where they are larger. */
  look: 'open' | 'collapsed' | 'phone'
  /** What comes after a group's address. */
  tab?: string
  /** On a phone, choosing one takes the place of the list. */
  onChoose?: (isSame: boolean) => void
}

const byName = (a: Group, b: Group) => a.name.localeCompare(b.name)

/** All of the person's groups, in an order that never changes by itself. */
export function GroupLinks({ groupId, look, ...links }: GroupLinksProps) {
  const groups = useGroups()
  const toDo = useToDo()
  const version = useSyncExternalStore(onDecimalsChange, decimalsVersion)
  const [query, setQuery] = useState('')
  const [isUnfolded, setUnfolded] = useState<boolean>()
  const list = useRef<HTMLDivElement>(null)
  const archivedId = useId()
  const isCollapsed = look === 'collapsed'

  const all = groups.data ?? []
  const hasSearch = !isCollapsed && all.length >= LONG
  const found = all
    .filter(({ name }) => !hasSearch || !query || hasWords(query, name))
    .toSorted(byName)
  const active = found.filter(({ status }) => status !== 'ARCHIVED')
  const archived = found.filter(({ status }) => status === 'ARCHIVED')
  const showsArchived =
    // A search looks in them too, and the open group is never out of sight.
    (hasSearch && query !== '') ||
    (isUnfolded ?? archived.some(({ id }) => id === groupId))

  // The open group is in sight, however long the list.
  const isLoaded = groups.data !== undefined
  useLayoutEffect(() => {
    const box = list.current
    const row = box?.querySelector<HTMLElement>('[aria-current]')
    if (!box || !row) return
    const [outer, inner] = [box, row].map((one) => one.getBoundingClientRect())
    if (inner!.top < outer!.top) box.scrollTop += inner!.top - outer!.top
    else if (inner!.bottom > outer!.bottom)
      box.scrollTop += inner!.bottom - outer!.bottom
  }, [groupId, isLoaded, isCollapsed])

  const needsOf = (id: string) =>
    toDo.data?.filter((one) => one.groupId === id).length ?? 0
  const row = (group: Group) => (
    <li key={group.id}>
      <GroupLink
        group={group}
        needs={needsOf(group.id)}
        isHere={group.id === groupId}
        look={look}
        {...links}
      />
    </li>
  )
  return (
    <>
      {version === 0 && <LoadCurrencies />}
      {look === 'open' && (
        <p
          aria-hidden="true"
          className="px-4 pt-4 pb-1.5 text-muted-foreground"
        >
          Your groups
        </p>
      )}
      {hasSearch && (
        <div className={`flex ${look === 'phone' ? 'px-5 pb-3' : 'px-3 pb-2'}`}>
          <SearchBox
            label="Search your groups"
            placeholder="Search"
            query={query}
            onQuery={setQuery}
            isInstant
          />
        </div>
      )}
      <div
        ref={list}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin] ${isCollapsed ? 'pt-2' : ''}`}
      >
        {groups.isPending && (
          <div role="status">
            <span className="sr-only">Loading your groups…</span>
            <div aria-hidden="true" className="grid animate-waiting gap-2 p-4">
              <div className="h-7 bg-settled" />
              <div className="h-7 bg-settled" />
              <div className="h-7 bg-settled" />
            </div>
          </div>
        )}
        {groups.isLoadingError && !isCollapsed && (
          <div
            role="alert"
            className="grid justify-items-start gap-3 px-4 py-2"
          >
            <p>
              Couldn’t load your groups.
              <ErrorReference error={groups.error} />
            </p>
            <Button variant="outline" onClick={() => void groups.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {groups.data?.length === 0 && !isCollapsed && (
          <p className="px-4 py-1">None yet</p>
        )}
        {hasSearch && (
          <p role="status" className="px-4 py-1 wrap-anywhere empty:hidden">
            {query && found.length === 0 && `No groups match “${query}”`}
          </p>
        )}
        <ul>{active.map(row)}</ul>
        {archived.length > 0 && !isCollapsed && (
          <>
            <button
              type="button"
              aria-expanded={showsArchived}
              aria-controls={showsArchived ? archivedId : undefined}
              onClick={() => setUnfolded(!showsArchived)}
              className={`flex w-full cursor-pointer items-center justify-between py-2 text-left text-muted-foreground -outline-offset-3 hover:bg-muted hover:text-ink ${look === 'phone' ? 'min-h-16 border-t px-5' : 'mt-1 min-h-11 px-4'}`}
            >
              Archived, {archived.length}
              <ChevronDownIcon
                aria-hidden="true"
                className={`size-4.5 shrink-0 ${showsArchived ? 'rotate-180' : ''}`}
              />
            </button>
            {showsArchived && <ul id={archivedId}>{archived.map(row)}</ul>}
          </>
        )}
      </div>
    </>
  )
}

/** Only while it isn't known how to write an amount. */
function LoadCurrencies() {
  useCurrencies()
  return null
}

type GroupLinkProps = Pick<GroupLinksProps, 'look' | 'tab' | 'onChoose'> & {
  group: Group
  needs: number
  isHere: boolean
}

function GroupLink({
  group,
  needs,
  isHere,
  look,
  tab = '',
  onChoose,
}: GroupLinkProps) {
  const { pathname } = useLocation()
  const shapes = useGroupShapes()
  const isHidden = useHidden()
  const { name, yourBalance, currency } = group
  const to = `/groups/${group.id}${tab}`
  const isKnown = yourBalance === 0 || decimalsOf(currency) !== undefined
  const isPhone = look === 'phone'
  const isCollapsed = look === 'collapsed'
  const said = [
    needs > 0 && describeNeeds(needs),
    isKnown &&
      (yourBalance === 0
        ? 'you’re square'
        : `${yourBalance > 0 ? 'you are owed' : 'you owe'} ${formatMoney(Math.abs(yourBalance), currency)}`),
  ].filter(Boolean)
  return (
    <Link
      to={to}
      replace={onChoose !== undefined}
      onClick={(event) => {
        if (!onChoose || event.metaKey || event.ctrlKey || event.shiftKey)
          return
        if (isHere) event.preventDefault()
        onChoose(isHere)
      }}
      // Also on a page inside the group.
      aria-current={isHere ? (pathname === to ? 'page' : 'true') : undefined}
      data-tip={isCollapsed ? name : undefined}
      data-tip-side="right"
      className={`${marked} ${isCollapsed ? 'justify-center py-2' : isPhone ? 'min-h-16 gap-3.5 border-t px-5 py-2' : 'gap-3 px-4 py-1.5'}`}
    >
      <span className="relative shrink-0">
        <Avatar
          {...groupAvatar(group, shapes)}
          className={isCollapsed ? 'size-9' : isPhone ? 'size-10' : 'size-7'}
        />
        {isCollapsed && <Count count={needs} isOnShape />}
      </span>
      {isCollapsed ? (
        <span className="sr-only">{name}</span>
      ) : (
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5">
          <span
            data-tip-cut={isPhone ? undefined : ''}
            className={
              isPhone
                ? 'min-w-0 flex-[1_1_7rem] text-lg leading-[1.3] wrap-anywhere'
                : 'min-w-0 flex-[1_1_4rem] truncate'
            }
          >
            {name}
          </span>
          <span
            aria-hidden="true"
            className="ml-auto flex max-w-full items-center gap-2.5 font-normal"
          >
            <Count count={needs} />
            {isKnown && (
              <span className="min-w-0 text-[0.9375rem] wrap-anywhere text-muted-foreground">
                {yourBalance === 0
                  ? 'Square'
                  : heard(
                      `${yourBalance > 0 && !isHidden ? '+' : ''}${formatAmount(yourBalance, currency)}`,
                    )}
              </span>
            )}
          </span>
        </span>
      )}
      <span className="sr-only">
        {spoken(said.map((words) => `, ${words}`).join(''))}
      </span>
    </Link>
  )
}
