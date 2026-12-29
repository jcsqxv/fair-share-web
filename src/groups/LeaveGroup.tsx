import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { useVisited } from '@/app/visited'
import { useBalances, useOwnPayments } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'
import { describeWaiting } from '@/settlements/describePayment'
import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { formatMoney } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { Box } from './Box'
import { describeAdminError } from './describeAdminError'
import { useGroup } from './useGroup'
import { toDoKey } from './useToDo'

type Group = components['schemas']['GroupDetailDTO']

const all = new Intl.ListFormat('en-GB', { type: 'conjunction' })

export function LeaveGroup({ group }: { group: Group }) {
  const { canChange } = useGroup(group.id)
  const leave = useLeave(group)
  const { reasons, isKnown, failed, error, retry } = useReasonsToStay(group)
  return (
    <Section title="Leave this group">
      {leave.error && (
        <Notice role="alert" tone="problem" className="mb-3 md:px-5">
          {describeLeaveError(leave.error)}
          <ErrorReference error={leave.error} />
        </Notice>
      )}
      {!canChange ? (
        <Box>You can’t leave an archived group.</Box>
      ) : reasons.length > 0 ? (
        <Box>
          <p>
            You can’t leave yet:{' '}
            {heard(all.format(reasons.map(({ why }) => why)))}.
          </p>
          <p className="mt-1.5 flex flex-wrap gap-x-5 empty:hidden">
            {reasons.map(
              ({ to, link }) =>
                to && (
                  <Link
                    key={to}
                    to={to}
                    className="inline-flex min-h-8 items-center underline underline-offset-4 hover:decoration-2"
                  >
                    {link}
                  </Link>
                ),
            )}
          </p>
        </Box>
      ) : failed ? (
        <Notice
          role="alert"
          tone="problem"
          className="md:px-5"
          action={
            <Button variant="outline" onClick={retry}>
              Try again
            </Button>
          }
        >
          Couldn’t check whether you can leave.
          <ErrorReference error={error} />
        </Notice>
      ) : (
        isKnown && (
          <>
            <p className="mb-3">Past expenses stay in the group.</p>
            <ConfirmDialog
              trigger={
                <Button variant="destructive" disabled={leave.isPending}>
                  {leave.isPending ? 'Leaving…' : 'Leave group'}
                </Button>
              }
              title={`Leave ${group.name}?`}
              description="You’ll need a new invite to come back."
              confirmLabel="Leave"
              dismissLabel="Stay"
              destructive
              onConfirm={() => leave.mutate()}
            />
          </>
        )
      )}
    </Section>
  )
}

function useLeave({ id: groupId, name }: Group) {
  const tell = useTell()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { forget } = useVisited()
  return useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/groups/{groupId}/leave', {
          params: { path: { groupId } },
        }),
      ),
    onSuccess: async () => {
      forget(`/groups/${groupId}`)
      tell(`You left ${name}`)
      await navigate('/', { replace: true })
      // Only now, or the open page would ask for a group it can't have.
      queryClient.removeQueries({ queryKey: ['groups', groupId] })
      void queryClient.invalidateQueries({ queryKey: ['groups', 'list'] })
      void queryClient.invalidateQueries({ queryKey: toDoKey })
    },
    // Something changed since the page loaded, so show what.
    onError: () =>
      queryClient.invalidateQueries({ queryKey: ['groups', groupId] }),
  })
}

type Reason = { why: string; to?: string; link?: string }

/** What keeps the person in the group, by the API's rules. */
function useReasonsToStay(group: Group) {
  const you = useAccount().data?.id
  const { isAdmin } = useGroup(group.id)
  const balances = useBalances(group.id)
  const payments = useOwnPayments(group.id)
  const { nameOf } = usePeople(group.id)
  useHidden()
  const home = `/groups/${group.id}`
  const reasons: Reason[] = []

  const { totalOwed = 0, totalOwing = 0 } = balances.data ?? {}
  const net = totalOwed - totalOwing
  if (net !== 0) {
    reasons.push({
      why: `you ${net > 0 ? 'are owed' : 'owe'} ${formatMoney(Math.abs(net), group.currency)}`,
      to: `${home}/balances`,
      link: 'See the balances',
    })
  }
  const waiting = payments.data?.find(({ status }) => status === 'PENDING')
  if (waiting) {
    reasons.push({
      why: describeWaiting(waiting, you, nameOf),
      to: `${home}/settlements/${waiting.id}`,
      link: 'See the payment',
    })
  }
  const admins = group.activeMembers.filter(({ role }) => role === 'ADMIN')
  if (group.activeMembers.length === 1) {
    reasons.push({ why: 'you’re the only member. You can archive it instead' })
  } else if (isAdmin && admins.length === 1) {
    reasons.push({
      why: 'you’re the only admin',
      to: `${home}/people`,
      link: 'Make someone else admin',
    })
  }
  return {
    reasons,
    isKnown: Boolean(you && balances.data && payments.data),
    failed: balances.isLoadingError || payments.isLoadingError,
    error: balances.isLoadingError ? balances.error : payments.error,
    retry: () => {
      if (balances.isLoadingError) void balances.refetch()
      if (payments.isLoadingError) void payments.refetch()
    },
  }
}

function describeLeaveError(error: Error): string {
  if (error instanceof ApiError) {
    // The API's own words for some of these have raw numbers in them.
    switch (error.code) {
      case 'UNSETTLED_BALANCE':
        return 'You can’t leave until you’re square.'
      case 'PENDING_SETTLEMENTS':
        return 'You can’t leave while a payment from or to you isn’t confirmed.'
      case 'BUSINESS_RULE_VIOLATION':
        return 'You can’t leave while you’re the only admin.'
      case 'ACCESS_DENIED':
        return 'You’re not in this group any more.'
    }
  }
  return describeAdminError(error)
}
