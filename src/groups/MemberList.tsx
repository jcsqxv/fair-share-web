import { useId, useState, type ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { Link } from 'react-router'

import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { netBalances } from '@/balances/standing'
import { useAllPayments, useBalances } from '@/balances/useBalances'
import { describeWaiting } from '@/settlements/describePayment'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Slides } from '@/components/Slides'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { ListTools } from '@/lists/ListTools'
import { useChoices } from '@/lists/useChoices'
import { useMost } from '@/lists/useMost'
import { describeFound, hasWords, LONG } from '@/lists/words'
import { isLongAmount } from '@/money/isLongAmount'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { formatAmount, formatMoney, shownAmount } from '@/money/money'
import { CallLink, WhatsAppLink } from '@/phone/PhoneLinks'
import { formatPhone } from '@/phone/phoneNumber'
import { describeAdminError } from './describeAdminError'
import { OwnPhone } from './OwnPhone'
import { useGroup } from './useGroup'
import { useChangeRole, useRemoveMember } from './useManageGroup'
import { useMembers } from './useMembers'

type Group = components['schemas']['GroupDetailDTO']
type Member = Group['activeMembers'][number]

const STEP = 12

const filters = [
  {
    name: 'show',
    label: 'Show',
    options: [
      { value: '', label: 'Everyone' },
      { value: 'admins', label: 'Admins' },
      { value: 'owes', label: 'Owes' },
      { value: 'owed', label: 'Is owed' },
      { value: 'square', label: 'Square' },
    ],
  },
  {
    name: 'sort',
    label: 'Order',
    options: [
      { value: '', label: 'Name' },
      { value: 'owes', label: 'Owes most' },
      { value: 'owed', label: 'Is owed most' },
    ],
  },
]

/**
 * Who is in a group now, the person first. A row opens when there is something
 * in it: a phone number, or what an admin can do.
 */
export function MemberList({ group }: { group: Group }) {
  const { you } = usePeople(group.id)
  const { isAdmin, canChange } = useGroup(group.id)
  const balances = useBalances(group.id)
  const [open, setOpen] = useState<string>()
  const tell = useTell()
  const net = balances.data && netBalances(balances.data.raw)
  const { query, values, all, tools } = useChoices(filters)
  const [most, setMost] = useMost(STEP, all)
  const { members: details } = useMembers(group.id)
  const phones = new Map(
    details.data?.map((one) => [one.userId, one.phoneNumber]),
  )
  const everyone = group.activeMembers
  const hasTools = everyone.length >= LONG
  const youFirst = (a: Member, b: Member) =>
    Number(b.userId === you) - Number(a.userId === you)
  const members = hasTools
    ? everyone
        .filter(({ userId, displayName, role }) => {
          const balance = net?.get(userId) ?? 0
          return (
            hasWords(query, displayName, userId === you ? 'you' : null) &&
            (!values.show ||
              (values.show === 'admins'
                ? role === 'ADMIN'
                : // Nobody is left out before it's known.
                  !net ||
                  (values.show === 'owes'
                    ? balance < 0
                    : values.show === 'owed'
                      ? balance > 0
                      : balance === 0)))
          )
        })
        .toSorted((a, b) => {
          const more = (net?.get(a.userId) ?? 0) - (net?.get(b.userId) ?? 0)
          return (
            (values.sort === 'owes' ? more : 0) ||
            (values.sort === 'owed' ? -more : 0) ||
            (values.sort ? 0 : youFirst(a, b)) ||
            a.displayName.localeCompare(b.displayName)
          )
        })
    : everyone.toSorted(youFirst)
  const shown = members.slice(0, most)
  return (
    <Section
      title={
        group.memberLimit == null
          ? `${everyone.length} ${everyone.length === 1 ? 'member' : 'members'}`
          : `${everyone.length} of ${group.memberLimit} people`
      }
    >
      {hasTools && (
        <ListTools
          label="Search members"
          {...tools}
          found={describeFound(members.length, ['member', 'members'], query)}
        />
      )}
      {balances.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mb-4 md:px-5"
          action={
            <Button variant="outline" onClick={() => void balances.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load who owes what.
          <ErrorReference error={balances.error} />
        </Notice>
      )}
      <ul className="border-b empty:hidden">
        {shown.map((member) => {
          const { userId } = member
          const row = {
            group,
            member,
            // Unknown isn't the same as square.
            balance: net && (net.get(userId) ?? 0),
          }
          const phone = userId === you ? undefined : phones.get(userId)
          const isManaged = isAdmin && canChange && userId !== you
          return (
            <Slides key={userId}>
              {userId === you || phone || isManaged ? (
                <OpeningRow
                  {...row}
                  isOpen={open === userId}
                  onToggle={() => setOpen(open === userId ? undefined : userId)}
                >
                  {userId === you && <OwnPhone group={group} />}
                  {phone && (
                    <>
                      <p className="mb-2.5 text-md wrap-anywhere">
                        {formatPhone(phone)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <WhatsAppLink number={phone} />
                        <CallLink number={phone} />
                      </div>
                    </>
                  )}
                  {isManaged && (
                    <div className={phone ? 'mt-5.5' : undefined}>
                      <MemberActions {...row} onChanged={tell} />
                    </div>
                  )}
                </OpeningRow>
              ) : (
                <li className="flex min-h-19 items-center gap-x-4 gap-y-1.5 border-t py-2.5 flex-wrap">
                  <MemberFacts {...row} />
                </li>
              )}
            </Slides>
          )
        })}
      </ul>
      <ShowMore
        shown={shown.length}
        total={members.length}
        first={STEP}
        onMore={() => setMost(most + STEP)}
        onLess={() => setMost(STEP)}
      />
    </Section>
  )
}

type RowProps = { group: Group; member: Member; balance: number | undefined }

const isLong = ({ group, balance = 0 }: RowProps) =>
  isLongAmount(shownAmount(Math.abs(balance), group.currency))

function MemberFacts(row: RowProps) {
  const { group, member, balance } = row
  const { you, shapes } = usePeople(group.id)
  useHidden()
  const isYou = member.userId === you
  return (
    <>
      <Avatar
        shape={shapes.get(member.userId)}
        tone={isYou ? 'you' : 'other'}
        className="size-11"
      />
      <span className="min-w-0 flex-1 wrap-anywhere basis-[3.5rem]">
        <span className="block text-lg leading-[1.3] font-medium">
          {isYou ? 'You' : member.displayName}
        </span>{' '}
        <span className="block text-muted-foreground">
          {member.role === 'ADMIN' ? 'Admin' : 'Member'}
        </span>
      </span>{' '}
      {balance !== undefined && (
        <span
          className={`ml-auto max-w-full shrink-0 text-right wrap-anywhere ${isLong(row) ? 'max-md:order-1 max-md:basis-full max-md:pl-15 max-md:text-left' : ''}`}
        >
          <span className="block text-xl leading-[1.3] font-medium wrap-anywhere">
            {balance === 0
              ? 'Square'
              : heard(formatAmount(Math.abs(balance), group.currency))}
          </span>{' '}
          {balance !== 0 && (
            <span className="block text-muted-foreground">
              {balance > 0
                ? isYou
                  ? 'You are owed'
                  : 'Is owed'
                : isYou
                  ? 'You owe'
                  : 'Owes'}
            </span>
          )}
        </span>
      )}
    </>
  )
}

type OpeningRowProps = RowProps & {
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}

function OpeningRow({ isOpen, onToggle, children, ...row }: OpeningRowProps) {
  const id = useId()
  return (
    <li className="border-t">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={onToggle}
        className="flex min-h-19 w-full cursor-pointer items-center gap-x-4 gap-y-1.5 py-2.5 text-left hover:bg-muted flex-wrap"
      >
        <MemberFacts {...row} />
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div id={id} hidden={!isOpen} className="pb-5 md:pl-15">
        {isOpen && children}
      </div>
    </li>
  )
}

function MemberActions({
  group,
  member: { userId, displayName, role },
  balance,
  onChanged,
}: RowProps & {
  onChanged: (text: string, options?: { takesFocus: boolean }) => void
}) {
  const { nameOf } = usePeople(group.id)
  const name = nameOf(userId, displayName)
  const change = useChangeRole(group.id, userId, (now) =>
    onChanged(`${name} is ${now === 'ADMIN' ? 'an admin' : 'a member'} now`),
  )
  const remove = useRemoveMember(group.id, userId, () =>
    // The row goes, and the button with it.
    onChanged(`${name} was removed`, { takesFocus: true }),
  )
  const isAdmin = role === 'ADMIN'
  const isBusy = change.isPending || remove.isPending
  const error = change.error ?? remove.error
  const blocker = useBlocker(group, userId, name, balance)
  return (
    <>
      {error && (
        <Notice role="alert" tone="problem" className="mb-3 md:px-5">
          {describeAdminError(error)}
          <ErrorReference error={error} />
        </Notice>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <ConfirmDialog
          trigger={
            <Button variant="outline" className="px-3.5" disabled={isBusy}>
              {change.isPending
                ? 'Saving…'
                : isAdmin
                  ? 'Stop being admin'
                  : 'Make admin'}
            </Button>
          }
          {...(isAdmin
            ? {
                title: `Stop ${name} being an admin?`,
                description: `${name} stays in ${group.name}, but can’t manage it any more.`,
                confirmLabel: 'Stop being admin',
                dismissLabel: `Keep ${name} as admin`,
                destructive: true,
              }
            : {
                title: `Make ${name} an admin?`,
                description: `${name} will be able to let people in, remove them, change the group’s details and archive it.`,
                confirmLabel: 'Make admin',
                dismissLabel: 'Not now',
              })}
          onConfirm={() => {
            remove.reset()
            change.mutate(isAdmin ? 'MEMBER' : 'ADMIN')
          }}
        />
        {blocker ?? (
          <ConfirmDialog
            trigger={
              <Button
                variant="destructive"
                className="px-3.5"
                disabled={isBusy}
              >
                {remove.isPending ? 'Removing…' : 'Remove'}
              </Button>
            }
            title={`Remove ${name} from ${group.name}?`}
            description={`${name} loses access straight away, and an admin has to let them in if they come back. Past expenses stay.`}
            confirmLabel="Remove"
            dismissLabel={`Keep ${name}`}
            destructive
            onConfirm={() => {
              change.reset()
              remove.mutate()
            }}
          />
        )}
      </div>
    </>
  )
}

/** What has to be settled before someone can be removed, if anything. */
function useBlocker(
  group: Group,
  userId: string,
  name: string,
  balance: number | undefined,
): ReactNode {
  const { you, nameOf } = usePeople(group.id)
  useHidden()
  const waiting = useAllPayments(group.id).data?.find(
    ({ status, payer, recipient }) =>
      status === 'PENDING' && (payer.id === userId || recipient.id === userId),
  )
  if (balance) {
    return (
      <Blocker
        to={`/groups/${group.id}/balances`}
        link="See the balances"
        reason={`${name} ${balance > 0 ? 'is owed' : 'owes'} ${formatMoney(Math.abs(balance), group.currency)}`}
      />
    )
  }
  if (waiting) {
    return (
      <Blocker
        to={`/groups/${group.id}/settlements/${waiting.id}`}
        link="See the payment"
        reason={describeWaiting(waiting, you, nameOf)}
      />
    )
  }
}

function Blocker(props: { to: string; link: string; reason: string }) {
  return (
    <p className="min-w-0 flex-[1_1_14rem] wrap-anywhere text-muted-foreground">
      Can’t be removed yet: {heard(props.reason)}.{' '}
      <Link
        to={props.to}
        className="text-foreground underline underline-offset-4 hover:decoration-2"
      >
        {props.link}
      </Link>
    </p>
  )
}
