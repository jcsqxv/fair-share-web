import type { ReactNode } from 'react'

import { PhotoButton } from '@/components/PhotoButton'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { describePhotoError } from './photoError'

type PhotoProblemProps = {
  error: Error | null
  retryLabel?: string
  onRetry: () => void
  onReload: () => void
  /** Leave it out where there is a button for it right beside. */
  onChoose?: (photo: File) => void
  onRefuse?: (reason: string) => void
  className?: string
  /** Around the reason. */
  children?: (reason: string) => ReactNode
}

/** Why a photo wasn't saved, with the way out. */
export function PhotoProblem({
  error,
  retryLabel = 'Try again',
  onRetry,
  onReload,
  onChoose,
  onRefuse = () => undefined,
  className,
  children = (reason) => reason,
}: PhotoProblemProps) {
  const { text, next } = describePhotoError(error)
  const actions = {
    retry: (
      <Button variant="strong" onClick={onRetry}>
        {retryLabel}
      </Button>
    ),
    reload: (
      <Button variant="strong" onClick={onReload}>
        Show the latest
      </Button>
    ),
    choose: onChoose && (
      <PhotoButton variant="strong" onChoose={onChoose} onRefuse={onRefuse}>
        Choose another
      </PhotoButton>
    ),
  }
  return (
    <Notice
      role="alert"
      tone="problem"
      action={actions[next]}
      className={className}
    >
      {children(text)}
    </Notice>
  )
}
