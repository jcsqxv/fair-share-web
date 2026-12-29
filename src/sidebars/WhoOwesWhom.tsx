import { paymentState } from '@/balances/paymentState'
import { withPayments } from '@/balances/standing'
import { useAllPayments, useBalances } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'
import { Avatar } from '@/components/ui/avatar'
import { useMembers } from '@/groups/useMembers'
import { formatMoney } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { SideError, SideLoading } from './SideState'

const tones = {
  other: 'block-other',
  waiting: 'block-waiting',
  problem: 'block-problem',
}

/**
 * The payments that would leave a group square. Only to read: the buttons for
 * them are on the page.
 */
export function WhoOwesWhom({ groupId }: { groupId: string }) {
  const { you, shapes, nameOf, sentence } = usePeople(groupId)
  const { members } = useMembers(groupId)
  const balances = useBalances(groupId)
  const payments = useAllPayments(groupId)
  useHidden()

  const failed = balances.isLoadingError
    ? balances
    : payments.isLoadingError
      ? payments
      : undefined
  if (failed) {
    return (
      <SideError
        error={failed.error!}
        what="the balances"
        onRetry={() => void failed.refetch()}
      />
    )
  }
  if (!balances.data || !payments.data || !you || members.isPending) {
    return <SideLoading label="Loading the balances…" />
  }
  const { simplified, currency } = balances.data
  if (simplified.length === 0) {
    return <p className="p-4">Everyone is square. There’s nothing to pay.</p>
  }
  return (
    <ul className="grid gap-1 py-1">
      {withPayments(simplified, payments.data, you).map((one) => {
        const { payerId, payerName, recipientId, recipientName, amount } = one
        const { label, tone } = paymentState({
          amount,
          currency,
          payment: one.payment,
          payer: nameOf(payerId, payerName),
          recipient: nameOf(recipientId, recipientName),
          youPay: payerId === you,
          youReceive: recipientId === you,
          canChange: false,
        })
        return (
          <li
            key={`${payerId} ${recipientId}`}
            className={`flex min-h-16 items-center gap-3.5 px-4 py-2.5 ${tones[tone]}`}
          >
            <Avatar
              shape={shapes.get(payerId)}
              tone={tone}
              className="size-8 self-start"
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 wrap-anywhere">
              <span className="min-w-0 flex-[1_1_8rem] leading-snug font-medium">
                {sentence({ id: payerId, name: payerName }, ['owe', 'owes'], {
                  id: recipientId,
                  name: recipientName,
                })}
              </span>{' '}
              <span className="ml-auto font-bold">
                {heard(formatMoney(amount, currency))}
              </span>{' '}
              {label && (
                <span className="basis-full text-[0.9375rem] leading-snug">
                  {heard(label)}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
