import { Link } from 'react-router'

import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { formatAmount } from '@/money/money'
import { usePaymentList } from './useBalances'
import { usePeople } from './usePeople'

type Settlement = components['schemas']['SettlementDTO']

const states = {
  PENDING: { label: 'Waiting', tone: 'waiting' },
  DISPUTED: { label: 'Didn’t arrive', tone: 'problem' },
  CONFIRMED: { label: 'Confirmed', tone: undefined },
  CANCELLED: { label: 'Cancelled', tone: 'quiet' },
} as const

/** Every payment recorded in a group, whatever came of it. */
export function PaymentList({ groupId }: { groupId: string }) {
  const list = usePaymentList(groupId)
  const payments = list.data?.payments ?? []
  return (
    <Section title="Payments">
      {list.isPending && (
        <div role="status">
          <span className="sr-only">Loading the payments…</span>
          <div aria-hidden="true" className="grid animate-waiting gap-1">
            <div className="h-16 bg-muted" />
            <div className="h-16 bg-muted" />
          </div>
        </div>
      )}
      {list.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          action={
            <Button variant="outline" onClick={() => void list.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load the payments.
        </Notice>
      )}
      {list.data?.total === 0 && (
        <p className="border-y py-6 text-muted-foreground">No payments yet.</p>
      )}
      {payments.length > 0 && (
        <ul className="border-b">
          {payments.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} />
          ))}
        </ul>
      )}
      {list.isFetchNextPageError && (
        <Notice role="alert" tone="problem" className="mt-4">
          Couldn’t load more payments. Try again.
        </Notice>
      )}
      {list.data && (
        <ShowMore
          shown={payments.length}
          total={list.data.total}
          isLoading={list.isFetchingNextPage}
          onMore={() => void list.fetchNextPage()}
        />
      )}
    </Section>
  )
}

function PaymentRow({ payment }: { payment: Settlement }) {
  const { you, shapes, sentence } = usePeople(payment.groupId)
  const { payer, recipient } = payment
  const { label, tone } = states[payment.status]
  return (
    <li className="border-t">
      <Link
        to={`/groups/${payment.groupId}/settlements/${payment.id}`}
        className="flex min-h-19 pressable items-center gap-4 py-2.5"
      >
        <Avatar
          shape={shapes.get(payer.id)}
          tone={tone ?? (payer.id === you ? 'you' : 'other')}
          className="size-11"
        />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block text-lg leading-[1.3] font-medium">
            {sentence(
              { id: payer.id, name: payer.displayName },
              ['paid', 'paid'],
              { id: recipient.id, name: recipient.displayName },
            )}
          </span>{' '}
          <span className="block text-muted-foreground">
            {nameDate(payment.settledAt)}
          </span>
        </span>{' '}
        <span className="shrink-0 text-right">
          <span className="block text-xl leading-[1.3] font-medium">
            {formatAmount(payment.amount, payment.currency)}
          </span>{' '}
          <span className="block text-muted-foreground">{label}</span>
        </span>
      </Link>
    </li>
  )
}
