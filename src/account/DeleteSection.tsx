import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'

import { api, unwrap } from '@/api/client'
import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { deleteSignIn } from '@/auth/deleteSignIn'
import { ErrorReference } from '@/components/ErrorReference'
import { EntryRow } from '@/components/EntryRow'
import { Loading } from '@/components/Loading'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { useGroupShapes } from '@/groups/groupAvatar'
import { useGroups } from '@/groups/useGroups'
import { formatMoney, shownAmount } from '@/money/money'
import { heard } from '@/money/heard'
import { hideIn, useHidden } from '@/money/hidden'
import { isLongAmount } from '@/money/isLongAmount'
import { useUnsettledGroups } from './useUnsettledGroups'

export function DeleteSection() {
  const queryClient = useQueryClient()
  const groups = useGroups()
  const shapes = useGroupShapes()
  useHidden()
  const unsettled = useUnsettledGroups()
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/v1/account')),
    onSuccess: () => deleteSignIn(),
    // A balance may have changed since the page loaded.
    onError: () =>
      queryClient.invalidateQueries({ queryKey: ['groups', 'list'] }),
  })

  if (groups.isLoadingError) {
    return (
      <Notice
        role="alert"
        tone="problem"
        className="md:px-5"
        action={
          <Button variant="outline" onClick={() => void groups.refetch()}>
            Try again
          </Button>
        }
      >
        Couldn’t check whether you can delete your account.
        <ErrorReference error={groups.error} />
      </Notice>
    )
  }
  if (!unsettled) return <Loading label="Checking your groups…" />
  if (unsettled.length > 0) {
    return (
      <>
        <p className="mb-3.5 text-md">
          Settle these first. After that, you can delete your account here.
        </p>
        <ul className="border-b">
          {unsettled.map(({ id, name, currency, yourBalance }) => (
            <EntryRow
              key={id}
              to={`/groups/${id}/balances`}
              avatar={{
                shape: shapes.get(id),
                tone: yourBalance > 0 ? 'you' : 'other',
              }}
              title={name}
              detail={yourBalance > 0 ? 'You are owed' : 'You owe'}
              amount={formatMoney(Math.abs(yourBalance), currency)}
              isLong={isLongAmount(
                shownAmount(Math.abs(yourBalance), currency),
              )}
            />
          ))}
        </ul>
      </>
    )
  }

  const { error } = remove
  const blockers =
    error instanceof ApiError && error.code === 'ACCOUNT_DELETION_BLOCKED'
      ? error.details
      : []
  const isBusy = remove.isPending || remove.isSuccess
  return (
    <>
      {error && (
        <div role="alert" className="mb-6">
          {blockers.length === 0 ? (
            <Notice tone="problem" className="md:px-5">
              {heard(hideIn(describeFailure(error)))}
              <ErrorReference error={error} />
            </Notice>
          ) : (
            <>
              <p className="mb-3.5 text-md">
                Nothing was deleted. Sort these out first.
              </p>
              <ul className="border-b">
                {blockers.map(({ field: groupId, message }) => (
                  <li key={groupId} className="border-t">
                    <Link
                      to={`/groups/${groupId}`}
                      className="flex min-h-16 pressable items-center gap-4 py-2.5"
                    >
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        {heard(hideIn(message))}
                      </span>
                      <ChevronRightIcon
                        aria-hidden="true"
                        className="size-5 shrink-0"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <p className="mb-4 max-w-[60ch] text-pretty">
        This happens at once and can’t be undone. Your phone number and where
        you get paid are deleted too, and in a second step your email and
        password. Past expenses stay, under the name “Deleted user”. The{' '}
        <Link
          to="/privacy#deleting-your-account"
          className="underline underline-offset-4 hover:no-underline"
        >
          privacy policy
        </Link>{' '}
        says what else stays.
      </p>
      <ConfirmDialog
        trigger={
          <Button size="lg" variant="destructive" disabled={isBusy}>
            {isBusy ? 'Deleting…' : 'Delete my account'}
          </Button>
        }
        title="Delete your account?"
        description="This can’t be undone. Your email and password go too, in a second step: you give your password once more, then confirm."
        confirmLabel="Delete account"
        dismissLabel="Keep my account"
        destructive
        onConfirm={() => remove.mutate()}
      />
    </>
  )
}
