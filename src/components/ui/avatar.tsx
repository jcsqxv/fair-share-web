import { cn } from 'cn'

import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'

type AvatarProps = {
  /** Missing while the person is still loading. */
  shape: Shape | undefined
  /** The signed-in person, someone else, how a payment stands, or grey. */
  tone?: keyof typeof tones
  className?: string
}

const tones = {
  you: 'bg-you-icon text-on-icon',
  other: 'bg-other-icon text-on-icon',
  waiting: 'bg-waiting-icon text-on-icon',
  problem: 'bg-problem-icon text-on-icon',
  quiet: 'bg-settled-icon text-ink',
}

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
