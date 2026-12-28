import { useRef, useState } from 'react'
import { ChevronRightIcon, ImageIcon } from 'lucide-react'

import type { components } from '@/api/schema'
import { ApiError } from '@/api/errors'
import { nameMoment } from '@/app/dates'
import { useTell } from '@/app/messages'
import { MOST_PHOTOS, pickPhotos } from '@/components/photos'
import { PhotosButton } from '@/components/PhotoButton'
import { Section } from '@/components/Section'
import { SignedPhoto } from '@/components/SignedPhoto'
import { Notice } from '@/components/ui/notice'
import { PhotoNotice } from './PhotoNotice'
import { PhotoView } from './PhotoView'
import { useRemovePhoto, useSendPhotos, useSentPhotos } from './usePhotos'

type Expense = components['schemas']['ExpenseDetailDTO']
type Photo = Expense['photos'][number]

type ExpensePhotosProps = {
  expense: Expense
  canAdd: boolean
  canRemove: (photo: Photo) => boolean
  nameOf: (userId: string, displayName: string) => string
  /** Loads the expense again, with new links. */
  onReload: () => Promise<Expense | undefined>
}

/** The photos of an expense, each with who added it. */
export function ExpensePhotos({
  expense: { groupId, id: expenseId, photos: saved },
  canAdd,
  canRemove,
  nameOf,
  onReload,
}: ExpensePhotosProps) {
  const send = useSendPhotos()
  const { pending } = useSentPhotos({ expenseId })
  const { pending: fromForm } = useSentPhotos({ expenseId, withExpense: true })
  const [refusals, setRefusals] = useState<readonly string[]>([])
  const [openId, setOpenId] = useState<string>()
  const picker = useRef<HTMLInputElement>(null)
  const rows = useRef(new Map<string, HTMLButtonElement>())
  const heading = useRef<HTMLSpanElement>(null)
  const tell = useTell()
  /** Those that go once they can no longer be taken back. */
  const [removed, setRemoved] = useState<readonly string[]>([])
  const putBack = (id: string) =>
    setRemoved((ids) => ids.filter((one) => one !== id))
  const remove = useRemovePhoto(groupId, expenseId, (id, error) => {
    putBack(id)
    tell(describeRemoveError(error), { isProblem: true, error })
  })
  const photos = saved.filter(({ id }) => !removed.includes(id))
  if (saved.length === 0 && !canAdd) return null

  const count = photos.length + pending + fromForm
  const whoAdded = ({ addedBy }: Photo) =>
    nameOf(addedBy.id, addedBy.displayName)
  const renew = (id: string) => async () =>
    (await onReload())?.photos.find((photo) => photo.id === id)?.url

  function choose(files: File[]) {
    const picked = pickPhotos(files, count)
    setRefusals(picked.refusals)
    send({ groupId, expenseId, photos: picked.photos })
  }

  return (
    <Section
      title={
        <span ref={heading} tabIndex={-1} className="outline-none">
          Photos{' '}
          {photos.length > 0 && (
            <span className="text-base font-normal tracking-normal text-muted-foreground">
              {photos.length} of {MOST_PHOTOS}
            </span>
          )}
        </span>
      }
    >
      <div className="flex flex-col items-start gap-4">
        {photos.length > 0 && (
          <ul className="w-full border-b">
            {photos.map((photo) => (
              <li key={photo.id} className="border-t">
                <button
                  type="button"
                  ref={(row) => {
                    if (row) rows.current.set(photo.id, row)
                    return () => void rows.current.delete(photo.id)
                  }}
                  onClick={() => setOpenId(photo.id)}
                  className="flex min-h-19 w-full cursor-pointer items-center gap-4 py-2.5 text-left hover:bg-muted"
                >
                  <span className="flex size-14 shrink-0 items-center justify-center bg-settled">
                    <SignedPhoto
                      url={photo.url}
                      // The words beside it say what it is.
                      alt=""
                      onExpired={renew(photo.id)}
                      className="size-full object-cover"
                      fallback={<ImageIcon aria-hidden="true" />}
                    />
                  </span>
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block text-lg leading-[1.3] font-medium">
                      Added by {whoAdded(photo)}
                    </span>{' '}
                    <span className="block text-muted-foreground">
                      {nameMoment(photo.addedAt)}
                    </span>
                  </span>
                  <ChevronRightIcon
                    aria-hidden="true"
                    className="size-5 shrink-0"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
        {photos.length === 0 && (
          <p className="text-muted-foreground">
            A photo of the receipt, if there is one.
          </p>
        )}
        {canAdd && photos.length < MOST_PHOTOS && (
          <PhotosButton ref={picker} onChoose={choose}>
            Add photos
          </PhotosButton>
        )}
        {refusals.length > 0 && (
          <Notice
            role="alert"
            tone="problem"
            className="w-full wrap-anywhere md:px-5"
          >
            {refusals.join(' ')}
          </Notice>
        )}
        <PhotoNotice
          expenseId={expenseId}
          onRetry={() => picker.current?.focus()}
          className="w-full md:px-5"
        />
      </div>
      <PhotoView
        photos={photos}
        openId={openId}
        onOpenChange={setOpenId}
        whoAdded={whoAdded}
        canRemove={canRemove}
        onRemove={(id) => setRemoved((ids) => [...ids, id])}
        onRenew={renew}
        // Its row is gone, so the message takes the focus.
        onRemoved={(id) => {
          setOpenId(undefined)
          tell('Photo removed', {
            takesFocus: true,
            undo: () => putBack(id),
            send: () => remove.mutate(id),
          })
        }}
        onClosed={(id) =>
          (rows.current.get(id) ?? picker.current ?? heading.current)?.focus()
        }
      />
    </Section>
  )
}

function describeRemoveError(error: Error): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return error.message
    if (error.status < 500) return 'You can no longer remove this photo.'
  }
  return 'The photo wasn’t removed. Try again.'
}
