import { cn } from 'cn'

import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'

type AvatarProps = {
  /** Missing while the person is still loading. */
  shape: Shape | undefined
  /** Violet for the signed-in person, teal for others, or grey for anyone. */
  tone?: 'you' | 'other' | 'quiet'
  className?: string
}

const tones = { you: 'block-you', other: 'block-other', quiet: 'bg-muted' }

/**
 * A person's shape. Hidden from screen readers, and shapes can repeat, so
 * always show or announce the name beside it.
 */
export function Avatar({ shape, tone = 'other', className }: AvatarProps) {
  return (
    <span
      data-slot="avatar"
      aria-hidden="true"
      className={cn(
        'flex size-10 shrink-0 items-center justify-center',
        tones[tone],
        className,
      )}
    >
      {shape && <ShapeArt shape={shape} className="size-[65%] fill-current" />}
    </span>
  )
}
