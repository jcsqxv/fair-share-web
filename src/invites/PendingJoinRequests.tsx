import { useId, useState } from 'react'
import { ChevronDownIcon, ClockIcon } from 'lucide-react'
import { useLocation } from 'react-router'

import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { dayInText } from '@/app/dates'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { useJoinRequests, useWithdrawJoinRequest } from './useJoinRequests'

type PendingJoinRequestsProps = { onWithdrawn: () => void }

/** Rows for the groups the person has asked to join. */
export function PendingJoinRequests({ onWithdrawn }: PendingJoinRequestsProps) {
  const requests = useJoinRequests()
  const withdraw = useWithdrawJoinRequest()
  const tell = useTell()
  const justAsked = openRequest(useLocation().state)
  const pending = requests.data?.filter(({ status }) => status === 'PENDING')

  return (
    <>
      {requests.isLoadingError && (
        <li>
          <Notice
            role="alert"
            tone="problem"
            className="md:px-5"
            action={
              <Button variant="outline" onClick={() => void requests.refetch()}>
                Try again
              </Button>
            }
          >
            Couldn’t load your requests to join groups.
            <ErrorReference error={requests.error} />
          </Notice>
        </li>
      )}
      {withdraw.isError && (
        <li>
          <Notice role="alert" tone="problem" className="md:px-5">
            {formErrors(withdraw.error, []).general.join(' ')}
            <ErrorReference error={withdraw.error} />
          </Notice>
        </li>
      )}
      {pending?.map((request) => (
        <RequestRow
          key={request.id}
          request={request}
          isOpenAtFirst={request.id === justAsked}
          isWithdrawing={withdraw.isPending}
          onWithdraw={() =>
            withdraw.mutate(request.id, {
              onSuccess: () => {
                tell(`You’re no longer asking to join ${request.groupName}`)
                onWithdrawn()
              },
            })
          }
        />
      ))}
    </>
  )
}

/** Where joining sends someone who has to wait. */
const openRequest = (state: unknown): unknown =>
  typeof state === 'object' && state !== null && 'openRequest' in state
    ? state.openRequest
    : undefined

type RequestRowProps = {
  isOpenAtFirst: boolean
  request: components['schemas']['JoinRequestDTO']
  isWithdrawing: boolean
  onWithdraw: () => void
}

function RequestRow({
  request: { groupName, createdAt },
  isOpenAtFirst,
  isWithdrawing,
  onWithdraw,
}: RequestRowProps) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(isOpenAtFirst)
  return (
    <li className="border-t">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-19 w-full cursor-pointer items-center gap-x-4 gap-y-1.5 py-2.5 text-left hover:bg-muted flex-wrap"
      >
        <span className="flex size-11 shrink-0 items-center justify-center bg-settled-icon text-ink">
          <ClockIcon aria-hidden="true" className="size-7" />
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere basis-[6rem]">
          <span className="block text-lg leading-[1.3] font-medium">
            {groupName}
          </span>{' '}
          <span className="block text-muted-foreground">
            Asked to join {dayInText(createdAt)}
          </span>
        </span>{' '}
        <span className="ml-auto shrink-0 text-xl font-medium">Waiting</span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div
        id={id}
        hidden={!isOpen}
        className="flex-wrap items-center justify-between gap-x-5 gap-y-3 pb-5 pl-15 not-[[hidden]]:flex"
      >
        <p>An admin has to let you in. We’ll email you when they answer.</p>
        <ConfirmDialog
          trigger={
            <Button
              variant="outline"
              className="px-3.5"
              disabled={isWithdrawing}
            >
              {isWithdrawing ? 'Withdrawing…' : 'Withdraw request'}
            </Button>
          }
          title="Withdraw your request?"
          description={`The admins of ${groupName} won’t see it any more. To ask again, you’ll need the invite link.`}
          confirmLabel="Withdraw"
          dismissLabel="Keep waiting"
          destructive
          onConfirm={onWithdraw}
        />
      </div>
    </li>
  )
}
