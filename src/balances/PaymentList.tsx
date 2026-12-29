import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { countComments } from '@/comments/describeComments'
import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Avatar } from '@/components/ui/avatar'
import { Slides } from '@/components/Slides'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useMembers } from '@/groups/useMembers'
import { ListTools } from '@/lists/ListTools'
import { peopleOptions } from '@/lists/peopleOptions'
import { useChoices } from '@/lists/useChoices'
import { useKept } from '@/lists/useKept'
import { describeFound } from '@/lists/words'
import { formatAmount } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { usePaymentList } from './useBalances'
import { usePeople } from './usePeople'

type Settlement = components['schemas']['SettlementDTO']

/** What the payer did, for "you" and for anyone else. */
const verbs = {
  PENDING: ['paid', 'says they paid'],
  DISPUTED: ['paid', 'says they paid'],
  CONFIRMED: ['paid', 'paid'],
  CANCELLED: ['said you paid', 'said they paid'],
} as const

const states = {
  PENDING: { label: 'Waiting', tone: 'waiting' },
  DISPUTED: { label: 'Didn’t arrive', tone: 'problem' },
  CONFIRMED: { label: 'Confirmed', tone: undefined },
  CANCELLED: { label: 'Cancelled', tone: 'quiet' },
} as const

const showFilter = {
  name: 'show',
  label: 'Show',
  options: [
    { value: '', label: 'All' },
    ...Object.entries(states).map(([value, { label }]) => ({ value, label })),
  ],
}

const orderFilter = {
  name: 'sort',
  label: 'Order',
  options: [
    { value: '', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
    { value: 'largest', label: 'Largest' },
  ],
}

/** Every payment recorded in a group, whatever came of it. */
export function PaymentList({ groupId }: { groupId: string }) {
  const you = useAccount().data?.id
  const { members, shapes } = useMembers(groupId)
  const { query, values, tools } = useChoices([
    showFilter,
    {
      name: 'person',
      label: 'Person',
      options: peopleOptions(members.data ?? [], shapes, you),
      isLoading: members.isPending,
    },
    orderFilter,
  ])
  const list = usePaymentList(groupId, {
    query,
    status: values.show ?? '',
    userId: values.person ?? '',
    sort: values.sort ?? '',
  })
  const data = useKept(list.data)
  const payments = data?.rows ?? []
  const isOn = query !== '' || tools.count > 0
  const isEmpty = list.data?.total === 0 && !list.isPlaceholderData
  return (
    <Section title="Payments">
      {(isOn || (data && !isEmpty)) && (
        <ListTools
          label="Search people or notes"
          {...tools}
          found={
            list.isPlaceholderData
              ? 'Searching…'
              : list.data &&
                describeFound(list.data.total, ['payment', 'payments'], query)
          }
        />
      )}
      {list.isPending && !data && (
        <div role="status">
          <span className="sr-only">Loading the payments…</span>
          <div aria-hidden="true" className="grid animate-waiting gap-1">
            <div className="h-16 bg-muted" />
            <div className="h-16 bg-muted" />
          </div>
        </div>
      )}
      {list.isError && !list.data && (
        <Notice
          role="alert"
          tone="problem"
          action={
            <Button variant="outline" onClick={() => void list.refetch()}>
              Try again
            </Button>
          }
        >
          {data
            ? 'That didn’t work, so these are the payments from before.'
            : 'Couldn’t load the payments.'}
          <ErrorReference error={list.error} />
        </Notice>
      )}
      {isEmpty && !isOn && (
        <p className="border-y py-6 text-muted-foreground">No payments yet.</p>
      )}
      {payments.length > 0 && (
        <ul
          aria-busy={list.isPlaceholderData}
          className={`border-b ${list.isPlaceholderData ? 'opacity-60' : ''}`}
        >
          {payments.map((payment) => (
            <Slides key={payment.id}>
              <PaymentRow payment={payment} />
            </Slides>
          ))}
        </ul>
      )}
      {list.isFetchNextPageError && (
        <Notice role="alert" tone="problem" className="mt-4">
          Couldn’t load more payments. Try again.
          <ErrorReference error={list.error} />
        </Notice>
      )}
      {list.data && !list.isPlaceholderData && (
        <ShowMore
          shown={payments.length}
          total={list.data.total}
          isLoading={list.isFetchingNextPage}
          first={10}
          onMore={() => void list.fetchNextPage()}
          onLess={list.showLess}
        />
      )}
    </Section>
  )
}

function PaymentRow({ payment }: { payment: Settlement }) {
  const { you, shapes, sentence } = usePeople(payment.groupId)
  useHidden()
  const { payer, recipient } = payment
  const isClosed = payment.status === 'DISPUTED' && !payment.open
  const { label, tone } = states[payment.status]
  return (
    <li className="border-t">
      <Link
        to={`/groups/${payment.groupId}/settlements/${payment.id}`}
        className="flex min-h-19 pressable items-center gap-x-4 gap-y-1.5 py-2.5 flex-wrap"
      >
        <Avatar
          shape={shapes.get(payer.id)}
          tone={
            isClosed ? 'quiet' : (tone ?? (payer.id === you ? 'you' : 'other'))
          }
          className="size-11"
        />
        <span className="min-w-0 flex-1 wrap-anywhere basis-[3.5rem]">
          <span className="block text-lg leading-[1.3] font-medium">
            {sentence(
              { id: payer.id, name: payer.displayName },
              verbs[payment.status],
              { id: recipient.id, name: recipient.displayName },
            )}
          </span>{' '}
          <span className="block text-muted-foreground">
            {[nameDate(payment.settledAt), countComments(payment.commentCount)]
              .filter(Boolean)
              .join(', ')}
          </span>
        </span>{' '}
        <span className="ml-auto max-w-full shrink-0 text-right wrap-anywhere">
          <span className="block text-xl leading-[1.3] font-medium">
            {heard(formatAmount(payment.amount, payment.currency))}
          </span>{' '}
          <span className="block text-muted-foreground">
            {label}
            {isClosed && ', closed'}
          </span>
        </span>
      </Link>
    </li>
  )
}
