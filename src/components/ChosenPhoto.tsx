import { useEffect, useEffectEvent, useState } from 'react'
import { XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { isSmall, PhotoRefused, shrinkPhoto } from './shrinkPhoto'

type ChosenPhotoProps = {
  photo: File
  onRemove: () => void
  /** Gets why it can't be sent after all, once that is known. */
  onRefuse: (reason: string) => void
}

/** The name of a photo that was chosen, while it's made ready to send. */
export function ChosenPhoto({ photo, onRemove, onRefuse }: ChosenPhotoProps) {
  const [ready, setReady] = useState<File>()
  const refuse = useEffectEvent(onRefuse)
  useEffect(() => {
    let isGone = false
    shrinkPhoto(photo).then(
      () => {
        if (!isGone) setReady(photo)
      },
      (error: unknown) => {
        if (!isGone && error instanceof PhotoRefused) refuse(error.message)
      },
    )
    return () => {
      isGone = true
    }
  }, [photo])
  return (
    <div className="flex items-center gap-1 font-medium text-ink">
      <span className="min-w-0 wrap-anywhere">
        {photo.name}
        <span
          role="status"
          className="block text-base font-normal text-muted-foreground empty:hidden"
        >
          {ready !== photo && !isSmall(photo) && 'Making it smaller…'}
        </span>
      </span>
      <Button
        type="button"
        variant="link"
        className="px-3"
        aria-label={`Remove ${photo.name}`}
        data-tip="Remove"
        onClick={onRemove}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  )
}
