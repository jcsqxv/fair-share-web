import { useEffect, useRef, useState, type ReactNode } from 'react'

import { PhotoButton } from '@/components/PhotoButton'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { PhotoProblem } from './PhotoProblem'
import {
  useRemovePhoto,
  useSendPhoto,
  useSentPhoto,
  type PhotoOf,
} from './usePhotos'

type PhotoControlsProps = {
  of: PhotoOf
  hasPhoto: boolean
  canChange: boolean
  addLabel: string
  /** For a screen reader, when `addLabel` alone could be anyone's. */
  addName?: string
  /** What it is, after "Replace" and "Remove": "the receipt". */
  what: string
  onReload: () => void
  className?: string
  /** Another button, before these. */
  children?: ReactNode
}

/** Adds, replaces and removes a photo, and says what went wrong. */
export function PhotoControls({
  of,
  hasPhoto,
  canChange,
  addLabel,
  addName,
  what,
  onReload,
  className = '',
  children,
}: PhotoControlsProps) {
  const last = useSentPhoto(of)
  const send = useSendPhoto()
  const picker = useRef<HTMLInputElement>(null)
  const remove = useRemovePhoto(of)
  const isRemoved = remove.isSuccess && !hasPhoto
  useEffect(() => {
    // The button that had the focus is gone, together with the photo.
    if (isRemoved) picker.current?.focus()
  }, [isRemoved])
  const [refusal, setRefusal] = useState('')

  const isSending = last?.status === 'pending'
  // One chosen in the form has a message of its own, at the top of the page.
  const hasFailed = last?.status === 'error' && !last.sent?.withExpense
  function choose(photo: File) {
    setRefusal('')
    remove.reset()
    send.mutate({ ...of, photo })
  }

  return (
    <>
      <div className={`flex flex-wrap gap-2 empty:hidden ${className}`}>
        {children}
        {canChange && (
          <>
            <PhotoButton
              ref={picker}
              label={hasPhoto ? `Replace ${what}` : addName}
              isBusy={isSending}
              onChoose={choose}
              onRefuse={setRefusal}
            >
              {isSending ? 'Adding…' : hasPhoto ? 'Replace' : addLabel}
            </PhotoButton>
            {hasPhoto && (
              <ConfirmDialog
                trigger={
                  <Button variant="destructive" aria-label={`Remove ${what}`}>
                    {remove.isPending ? 'Removing…' : 'Remove'}
                  </Button>
                }
                title={`Remove ${what}?`}
                description="The photo is deleted for good. The expense stays as it is."
                confirmLabel="Remove photo"
                destructive
                onConfirm={() => remove.mutate()}
              />
            )}
          </>
        )}
      </div>
      {refusal ? (
        <Notice role="alert" tone="problem" className="w-full md:px-5">
          {refusal}
        </Notice>
      ) : hasFailed ? (
        <PhotoProblem
          className="w-full md:px-5"
          error={last.error}
          onRetry={() => last.sent && choose(last.sent.photo)}
          onReload={onReload}
        />
      ) : (
        remove.isError && (
          <PhotoProblem
            className="w-full md:px-5"
            error={remove.error}
            onRetry={() => remove.mutate()}
            onReload={onReload}
          >
            {(reason) =>
              reason === 'That photo didn’t upload.'
                ? 'The photo wasn’t removed.'
                : reason
            }
          </PhotoProblem>
        )
      )}
    </>
  )
}
