import { formErrors } from '@/api/formErrors'
import { formatDay } from '@/app/dates'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { StatusTag } from '@/components/ui/status-tag'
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
          className="basis-full md:px-5"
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
        <Notice role="alert" tone="problem" className="basis-full md:px-5">
          {formErrors(withdraw.error, []).general.join(' ')}
        </Notice>
      )}
      {pending && pending.length > 0 && (
        <section className="min-w-0 flex-[1_1_18rem]">
          <h2 className="mb-3.5 text-[1.375rem] md:text-[1.625rem]">
            Waiting for approval
          </h2>
          <ul>
            {pending.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-2.5 border-t py-4"
              >
                <div className="min-w-0 flex-[1_1_9rem]">
                  <h3 className="text-xl leading-tight font-medium tracking-normal wrap-anywhere">
                    {request.groupName}
                  </h3>
                  <p className="mt-1 text-muted-foreground">
                    Asked {formatDay(request.createdAt)}
                  </p>
                </div>
                <StatusTag status={request.status} />
                <ConfirmDialog
                  trigger={
                    <Button variant="outline" disabled={withdraw.isPending}>
                      Withdraw{' '}
                      <span className="sr-only">
                        request to {request.groupName}
                      </span>
                    </Button>
                  }
                  title={`Stop asking to join ${request.groupName}?`}
                  description="You can ask again with the invite link while it works."
                  confirmLabel="Withdraw request"
                  destructive
                  onConfirm={() => withdraw.mutate(request.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
