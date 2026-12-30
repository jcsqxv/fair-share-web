import { useEffect, useState } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'

import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { askToConfirm } from '@/auth/confirmDeletion'
import {
  forgetNotDeleted,
  getNotDeleted,
  type NotDeleted,
} from '@/auth/deletion'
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
import { isGoogleOnly, usesGoogle } from './usesGoogle'
import { useUnsettledGroups } from './useUnsettledGroups'

type DeleteSectionProps = {
  account: components['schemas']['UserDetailDTO']
}

export function DeleteSection({ account }: DeleteSectionProps) {
  useHidden()
  // Said once: on the way back from confirming, and not on a later visit.
  const [notDeleted, setNotDeleted] = useState(getNotDeleted)
  useEffect(forgetNotDeleted, [])
  const blockers =
    notDeleted?.why === 'refused' &&
    notDeleted.error instanceof ApiError &&
    notDeleted.error.code === 'ACCOUNT_DELETION_BLOCKED'
      ? notDeleted.error.details
      : []
  return (
    <>
      {notDeleted &&
        (blockers.length > 0 ? (
          <div role="alert" className="mb-6">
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
          </div>
        ) : (
          <WhyNot reason={notDeleted} />
        ))}
      <Deletion
        confirmsWith={
          isGoogleOnly(account)
            ? 'Google'
            : usesGoogle(account)
              ? 'your password or Google'
              : 'your password'
        }
        hasBlockers={blockers.length > 0}
        onContinue={() => setNotDeleted(undefined)}
        onUnreachable={() => setNotDeleted({ why: 'unreachable' })}
      />
    </>
  )
}

const reasons: Record<Exclude<NotDeleted['why'], 'refused'>, string> = {
  'not-confirmed': 'You didn’t confirm, so nothing was deleted.',
  'too-late':
    'That took too long, so nothing was deleted. You can start again.',
  'someone-else':
    'You signed in to another account than the one you wanted to delete. Nothing was deleted.',
  'not-fresh':
    'Your new sign-in couldn’t be confirmed, so nothing was deleted. Try again later.',
  unreachable:
    'Couldn’t reach the sign-in page, so nothing was deleted. Check your connection, then try again.',
  'cut-off':
    'The connection dropped, and your account wasn’t deleted. You can try again.',
  unknown:
    'The connection dropped, so your account may or may not have been deleted. If your groups are missing, it was.',
}

function WhyNot({ reason }: { reason: NotDeleted }) {
  return (
    <Notice
      role="alert"
      tone={reason.why === 'not-confirmed' ? 'info' : 'problem'}
      className="mb-6 md:px-5"
    >
      {reason.why === 'refused' ? (
        <>
          Nothing was deleted. {heard(hideIn(describeFailure(reason.error)))}
          <ErrorReference error={reason.error} />
        </>
      ) : (
        reasons[reason.why]
      )}
    </Notice>
  )
}

type DeletionProps = {
  /** Such as "your password". */
  confirmsWith: string
  /** The groups in the way are listed already. */
  hasBlockers: boolean
  onContinue: () => void
  onUnreachable: () => void
}

/** What has to be settled first, or the button. */
function Deletion({
  confirmsWith,
  hasBlockers,
  onContinue,
  onUnreachable,
}: DeletionProps) {
  const groups = useGroups()
  const shapes = useGroupShapes()
  const unsettled = useUnsettledGroups()
  const [isOpening, setIsOpening] = useState(false)

  async function confirm() {
    setIsOpening(true)
    onContinue()
    try {
      // The browser leaves, so the button stays as it is.
      await askToConfirm()
    } catch {
      setIsOpening(false)
      onUnreachable()
    }
  }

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
    if (hasBlockers) return null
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

  return (
    <>
      <p className="mb-4 max-w-[60ch] text-pretty">
        This happens at once and can’t be undone. Your name, email, password,
        phone number and where you get paid are deleted. Past expenses stay,
        under the name “Deleted user”. The{' '}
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
          <Button size="lg" variant="destructive" disabled={isOpening}>
            {isOpening ? 'Opening…' : 'Delete account'}
          </Button>
        }
        title="Delete your account?"
        description={`This can’t be undone. Next, you confirm with ${confirmsWith}. Until then, nothing is deleted.`}
        confirmLabel="Continue"
        dismissLabel="Keep my account"
        onConfirm={() => void confirm()}
      />
    </>
  )
}
