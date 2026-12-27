import { cn } from 'cn'

/** The name with its mark: one share fitted into the square of the whole. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 text-[1.3125rem] font-black tracking-tight',
        className,
      )}
    >
      <LogoMark className="size-7" />
      FairShare
    </span>
  )
}

/** The mark has colours of its own, the same in both themes. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn('block shrink-0', className)}
    >
      <rect width="100" height="100" fill="#45d3b3" />
      <path d="M0 100V20.21A79.79 79.79 0 0 1 79.79 100Z" fill="#5b32e7" />
    </svg>
  )
}

/** The mark come apart, for when something went wrong. */
export function BrokenLogoMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-6 -14 122 124"
      className={cn('block overflow-visible', className)}
    >
      <path
        d="M0 0H100V100H79.79A79.79 79.79 0 0 0 0 20.21Z"
        transform="rotate(9 100 0) translate(6 -4)"
        className="fill-problem-shape"
      />
      <path
        d="M0 100V20.21A79.79 79.79 0 0 1 79.79 100Z"
        transform="translate(-4 6)"
        className="fill-ink"
      />
    </svg>
  )
}
