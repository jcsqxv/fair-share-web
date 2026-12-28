import { ApiError } from '@/api/errors'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { canRetry, describePhotoError } from './photoError'
import { useSentPhotos } from './usePhotos'

type PhotoNoticeProps = {
  expenseId: string
  /** For the ones chosen in the form, or else the ones added on the page. */
  withExpense?: boolean
  onRetry?: () => void
  className?: string
}

const count = (photos: number) =>
  photos === 1 ? '1 photo' : `${photos} photos`

/** Tells how the photos are doing that were just added to an expense. */
export function PhotoNotice({
  expenseId,
  withExpense = false,
  onRetry,
  className,
}: PhotoNoticeProps) {
  const { pending, failed, forget, retry } = useSentPhotos({
    expenseId,
    withExpense,
  })
  if (pending > 0) {
    return (
      <Notice role="status" className={className}>
        Adding {count(pending)}…
      </Notice>
    )
  }
  if (failed.length === 0) return null

  const again = failed.filter(({ error }) => canRetry(error))
  const reasons = new Set(
    failed.map(({ error, sent }) => describePhotoError(error, sent.photo.name)),
  )
  const isOne = failed.length === 1
  // One reference is enough to find the others by.
  const referenced = failed.find(
    ({ error }) => error instanceof ApiError && error.reference,
  )
  return (
    <Notice
      role="alert"
      tone="problem"
      className={className}
      action={
        <span className="flex flex-wrap gap-2.5">
          {again.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                retry(again.map(({ sent }) => sent))
                onRetry?.()
              }}
            >
              Send {count(again.length)} again
            </Button>
          )}
          <Button
            variant="link"
            className="px-2.5 text-current"
            onClick={() => {
              forget()
              onRetry?.()
            }}
          >
            Dismiss
          </Button>
        </span>
      }
    >
      <b className="block">
        {withExpense
          ? `The expense is saved, but ${count(failed.length)} ${isOne ? 'isn’t' : 'aren’t'}`
          : `${count(failed.length)} ${isOne ? 'wasn’t' : 'weren’t'} added`}
      </b>
      <span className="wrap-anywhere">
        {[...reasons].join(' ')}
        {withExpense && ' The expense already counts.'}
      </span>
      <ErrorReference error={referenced?.error} />
    </Notice>
  )
}
