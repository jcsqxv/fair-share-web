import { useState, type ReactNode } from 'react'
import { XIcon } from 'lucide-react'
import { Dialog } from 'radix-ui'

import { Button } from '@/components/ui/button'
import { SignedPhoto } from './SignedPhoto'

type PhotoViewerProps = {
  /** The button that opens it. */
  trigger: ReactNode
  /** What the photo is, such as "Receipt for Groceries". */
  title: string
  url: string
  onExpired: () => Promise<string | null | undefined>
}

/** A photo over the whole page: all of it at first, then at full size. */
export function PhotoViewer({
  trigger,
  title,
  url,
  onExpired,
}: PhotoViewerProps) {
  const [isFull, setIsFull] = useState(false)
  return (
    <Dialog.Root onOpenChange={() => setIsFull(false)}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-behind-photo text-foreground outline-none"
        >
          <div className="flex items-center gap-2.5 block-ink py-2 pr-2.5 pl-5 md:px-10">
            <Dialog.Title className="min-w-0 flex-1 truncate text-[min(1.1875rem,6vw)] font-bold tracking-tight">
              {title}
            </Dialog.Title>
            <Button
              variant="link"
              className="min-h-11 px-2.5 text-[min(1rem,5.5vw)] text-current"
              onClick={() => setIsFull(!isFull)}
            >
              {isFull ? 'Fit to screen' : 'Full size'}
            </Button>
            <Dialog.Close
              data-tip="Close"
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center"
            >
              <XIcon aria-hidden="true" strokeWidth={2.75} />
              <span className="sr-only">Close</span>
            </Dialog.Close>
          </div>
          <div
            // Reachable, so that the arrow keys can scroll a large photo.
            tabIndex={isFull ? 0 : undefined}
            className="flex min-h-0 flex-1 overflow-auto -outline-offset-3"
          >
            <SignedPhoto
              url={url}
              alt={title}
              onExpired={onExpired}
              className={`m-auto ${isFull ? 'max-w-none shrink-0' : 'max-h-full max-w-full object-contain'}`}
            />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
