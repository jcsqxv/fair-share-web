import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useGroup } from '@/groups/useGroup'
import { formatMoney } from '@/money/money'
import { SettleUp } from './PaymentPlan'
import { useBalances, useSent } from './useBalances'

/** The payments that would clear what the person owes in a group. */
export function WhatYouOwe({ groupId }: { groupId: string }) {
  const you = useAccount().data?.id
  const { group } = useGroup(groupId)
  const balances = useBalances(groupId)
  const sent = useSent(groupId)
  if (!balances.data || !group.data) return null

  const { simplified, currency } = balances.data
  const own = simplified.filter(({ payerUserId }) => payerUserId === you)
  if (own.length === 0) return null
  const canSettle = group.data.status !== 'ARCHIVED'
  return (
    <Section title="What you owe" className="px-5 pt-7.5 md:px-10 md:pt-11">
      <ul>
        {own.map(({ recipientUserId, recipientDisplayName: name, amount }) => {
          const recorded = sent.data?.find(
            ({ recipient }) => recipient.id === recipientUserId,
          )
          return (
            <li
              key={recipientUserId}
              className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t py-4"
            >
              <div className="min-w-0 grow basis-50">
                <p className="text-lg leading-snug font-bold wrap-anywhere">
                  {own.length === 1
                    ? `One payment to ${name} clears it`
                    : `Pay ${name}`}
                </p>
                {recorded ? (
                  <p className="mt-0.5 wrap-anywhere text-muted-foreground">
                    {recorded.amount !== amount &&
                      `You recorded ${formatMoney(recorded.amount, currency)}. `}
                    Waiting for {name} to confirm.
                  </p>
                ) : (
                  canSettle && (
                    <p className="mt-0.5 wrap-anywhere text-muted-foreground">
                      Pay {name} outside the app, then record it with proof.
                    </p>
                  )
                )}
              </div>
              <span className="text-[1.1875rem] font-bold whitespace-nowrap">
                {formatMoney(amount, currency)}
              </span>
              {recorded ? (
                <Button asChild variant="outline" size="lg">
                  <Link to={`/groups/${groupId}/settlements/${recorded.id}`}>
                    See payment <span className="sr-only">to {name}</span>
                  </Link>
                </Button>
              ) : (
                canSettle &&
                // Without it, a payment could be recorded twice.
                sent.data && (
                  <SettleUp
                    groupId={groupId}
                    recipientId={recipientUserId}
                    name={name}
                  />
                )
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
