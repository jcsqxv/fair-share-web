import { useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ColourKey } from '@/components/ColourKey'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { LogoMark } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { peopleFor } from '@/expenses/draft'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { BeforePlan } from './BeforePlan'
import { OtherPayments, PaymentPlan } from './PaymentPlan'
import { MemberBalances, OtherMembers } from './MemberBalances'
import { claimsOn, matchPlan, memberBalances } from './standing'
import { useBalances, usePending } from './useBalances'

/** Everyone's balance, and the payments that would settle them. */
export function BalancesPage() {
  const { id = '' } = useParams()
  const you = useAccount().data?.id
  const { group } = useGroup(id)
  const { shapes } = useMembers(id)
  const balances = useBalances(id)
  const pending = usePending(id)

  if (balances.isLoadingError) {
    return (
      <ErrorState
        error={balances.error}
        what="the balances"
        onRetry={() => void balances.refetch()}
      />
    )
  }
  if (!balances.data || !group.data || !you) {
    return <Loading label="Loading the balances…" />
  }

  const { raw, simplified, currency } = balances.data
  const people = peopleFor(
    group.data.activeMembers,
    you,
    raw.flatMap((debt) => [
      { userId: debt.fromUserId, displayName: debt.fromDisplayName },
      { userId: debt.toUserId, displayName: debt.toDisplayName },
    ]),
  )
  const recorded = pending.data ?? []
  const { planned, others } = matchPlan(simplified, recorded, you)
  const all = { balances: memberBalances(raw, people), currency, shapes }
  const byId = new Map(people.map((person) => [person.userId, person]))
  const payments = {
    groupId: id,
    currency,
    people: byId,
    shapes,
    knowsRecorded: pending.data !== undefined,
    isArchived: group.data.status === 'ARCHIVED',
  }
  const isSettled = simplified.length === 0
  return (
    <>
      <h2 className="sr-only">Balances</h2>
      {isSettled ? (
        <AllSquare groupName={group.data.name} />
      ) : (
        <>
          <MemberBalances {...all} claims={claimsOn(recorded, you)} />
          <ColourKey />
        </>
      )}
      {pending.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mt-1"
          action={
            <Button variant="outline" onClick={() => void pending.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t check which payments are recorded.
        </Notice>
      )}
      <div className="flex flex-col gap-10 px-5 pt-7.5 pb-10 empty:hidden md:flex-row md:items-start md:gap-16 md:px-10 md:pt-11 md:pb-16">
        <div className="flex min-w-0 flex-col gap-10 empty:hidden md:flex-2">
          {!isSettled && (
            <PaymentPlan
              {...payments}
              groupName={group.data.name}
              payments={planned}
            />
          )}
          <OtherPayments {...payments} payments={others} />
          {!isSettled && <OtherMembers {...all} />}
        </div>
        <div className="flex min-w-0 flex-col gap-10 empty:hidden md:flex-1">
          <BeforePlan balances={balances.data} people={byId} shapes={shapes} />
        </div>
      </div>
    </>
  )
}

function AllSquare({ groupName }: { groupName: string }) {
  return (
    <div className="flex min-h-100 flex-col justify-between gap-8 bg-settled px-5 py-7 md:min-h-110 md:px-10 md:py-10">
      <LogoMark className="size-40 md:size-47" />
      <div>
        <h3 className="text-[4rem] leading-[0.9] font-black tracking-[-0.045em] md:text-[6.5rem]">
          All square
        </h3>
        <p className="mt-3.5 text-lg font-semibold wrap-anywhere">
          Nobody in {groupName} owes anything.
        </p>
      </div>
    </div>
  )
}
