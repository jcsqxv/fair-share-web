import { formErrors } from '@/api/formErrors'
import { formatDay } from '@/app/dates'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { useJoinRequests, useWithdrawJoinRequest } from './useJoinRequests'

/** Groups the person has asked to join. Shows nothing when there are none. */
export function PendingJoinRequests() {
  const requests = useJoinRequests()
  const withdraw = useWithdrawJoinRequest()
  const pending = requests.data?.filter(({ status }) => status === 'PENDING')

  return (
    <>
      {requests.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          action={
            <Button variant="outline" onClick={() => void requests.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load your requests to join groups.
        </Notice>
      )}
      {withdraw.isError && (
        <Notice role="alert" tone="problem">
          {formErrors(withdraw.error, []).general.join(' ')}
        </Notice>
      )}
      {pending && pending.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Waiting for approval</h2>
          {pending.map((request) => (
            <Card
              key={request.id}
              className="flex-row flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-[1_1_14rem]">
                <h3 className="font-sans text-base tracking-normal wrap-anywhere">
                  {request.groupName}
                </h3>
                <p className="text-sm text-muted-foreground">
                  You asked to join {asked(request.createdAt)}. An admin has to
                  approve it.
                </p>
              </div>
              <ConfirmDialog
                trigger={
                  <Button variant="outline" disabled={withdraw.isPending}>
                    Withdraw request{' '}
                    <span className="sr-only">to {request.groupName}</span>
                  </Button>
                }
                title={`Stop asking to join ${request.groupName}?`}
                description="You can ask again with the invite link while it works."
                confirmLabel="Withdraw request"
                onConfirm={() => withdraw.mutate(request.id)}
              />
            </Card>
          ))}
        </section>
      )}
    </>
  )
}

function asked(instant: string): string {
  const day = formatDay(instant)
  return day === 'today' ? day : `on ${day}`
}
