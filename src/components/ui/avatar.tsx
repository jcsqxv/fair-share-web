import { cn } from 'cn'

import type { Shape } from '@/account/shapes'

type AvatarProps = {
  /** Missing while the person is still loading. */
  shape: Shape | undefined
  /** Whether it stands for the signed-in person. */
  isYou?: boolean
  className?: string
}

/**
 * A person's shape. Hidden from screen readers, and shapes can repeat, so
 * always show or announce the name beside it.
 */
export function Avatar({ shape, isYou = false, className }: AvatarProps) {
  return (
    <span
      data-slot="avatar"
      aria-hidden="true"
      className={cn(
        'flex size-10 shrink-0 items-center justify-center',
        isYou ? 'block-you' : 'block-other',
        className,
      )}
    >
      {shape && (
        <svg viewBox="0 0 100 100" className="size-[65%] fill-current">
          <path
            fillRule="evenodd"
            d={shape.path}
            transform={`rotate(${shape.turn} 50 50)`}
          />
        </svg>
      )}
    </span>
  )
}
