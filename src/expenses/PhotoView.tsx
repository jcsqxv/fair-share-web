import { useRef, type ReactNode } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from 'lucide-react'
import { Dialog } from 'radix-ui'

import type { components } from '@/api/schema'
import { nameMoment } from '@/app/dates'
import { SignedPhoto } from '@/components/SignedPhoto'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

type Photo = components['schemas']['ExpenseDetailDTO']['photos'][number]

type PhotoViewProps = {
  photos: readonly Photo[]
  /** The one that is shown. It's closed without one. */
  openId: string | undefined
  onOpenChange: (id: string | undefined) => void
  /** "you" or a name. */
  whoAdded: (photo: Photo) => string
  canRemove: (photo: Photo) => boolean
  /** Takes it off the page, which closes this. */
  onRemove: (id: string) => void
  /** Once it's closed after that. */
  onRemoved: (id: string) => void
  onRenew: (id: string) => () => Promise<string | undefined>
  /** Puts the focus back, given the last one that was shown. */
  onClosed: (id: string) => void
}

/** A photo over the whole page, with the way to the others. */
export function PhotoView({
  photos,
  openId,
  onOpenChange,
  whoAdded,
  canRemove,
  onRemove,
  onRemoved,
  onRenew,
  onClosed,
}: PhotoViewProps) {
  const last = useRef('')
  const isRemoving = useRef(false)
  const index = photos.findIndex(({ id }) => id === openId)
  const photo = photos[index]
  const go = (to: number) => {
    const next = photos[to]
    if (!next) return
    last.current = next.id
    onOpenChange(next.id)
  }
  return (
    <Dialog.Root
      open={photo !== undefined}
      onOpenChange={() => onOpenChange(undefined)}
    >
      <Dialog.Portal>
        {photo && (
          <Dialog.Content
            aria-describedby={undefined}
            onOpenAutoFocus={() => {
              last.current = photo.id
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              if (isRemoving.current) onRemoved(last.current)
              else onClosed(last.current)
              isRemoving.current = false
            }}
            onKeyDown={({ key }) => {
              if (key === 'ArrowLeft') go(index - 1)
              if (key === 'ArrowRight') go(index + 1)
            }}
            // Dark in the light theme too, so that the photo stands out.
            className="fixed inset-0 z-50 flex flex-col bg-behind-photo text-foreground scheme-dark outline-none"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-10">
              <div className="min-w-0 wrap-anywhere">
                <Dialog.Title className="font-sans text-[1.125rem] leading-[1.3] font-bold tracking-normal">
                  Added by {whoAdded(photo)}
                </Dialog.Title>
                {nameMoment(photo.addedAt)}
              </div>
              <Dialog.Close
                className={iconButton}
                aria-label="Close"
                data-tip="Close"
              >
                <XIcon aria-hidden="true" />
              </Dialog.Close>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center p-2">
              <SignedPhoto
                url={photo.url}
                alt={`Photo added by ${whoAdded(photo)}`}
                onExpired={onRenew(photo.id)}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-10">
              <span className="flex items-center gap-2">
                <Step
                  label="Previous photo"
                  isLast={index === 0}
                  onClick={() => go(index - 1)}
                >
                  <ChevronLeftIcon aria-hidden="true" />
                </Step>
                <Step
                  label="Next photo"
                  isLast={index === photos.length - 1}
                  onClick={() => go(index + 1)}
                >
                  <ChevronRightIcon aria-hidden="true" />
                </Step>
                <span role="status" className="ml-1.5">
                  {index + 1} of {photos.length}
                </span>
              </span>
              {canRemove(photo) && (
                <ConfirmDialog
                  trigger={<Button variant="destructive">Remove</Button>}
                  title="Remove this photo?"
                  description="It’s removed for everyone in the group."
                  confirmLabel="Remove photo"
                  dismissLabel="Keep it"
                  destructive
                  onConfirm={() => {
                    isRemoving.current = true
                    onRemove(photo.id)
                  }}
                />
              )}
            </div>
          </Dialog.Content>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const iconButton =
  'inline-flex size-12 shrink-0 cursor-pointer items-center justify-center bg-ink text-background aria-disabled:cursor-default aria-disabled:opacity-35'

type StepProps = {
  label: string
  isLast: boolean
  onClick: () => void
  children: ReactNode
}

/** Stays reachable at the end, so that the keyboard keeps its place. */
function Step({ label, isLast, onClick, children }: StepProps) {
  return (
    <button
      type="button"
      aria-label={label}
      data-tip={label}
      aria-disabled={isLast || undefined}
      onClick={onClick}
      className={iconButton}
    >
      {children}
    </button>
  )
}
