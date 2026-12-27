import type { ReactNode } from 'react'
import { cn } from 'cn'

type EmptyStateProps = {
  title: string
  /** What to do about it. */
  children: ReactNode
  action?: ReactNode
  className?: string
}

/** The dashed outline of a block that hasn't arrived. */
export function EmptyState({
  title,
  children,
  action,
  className,
}: EmptyStateProps) {
  return (
    <section
      className={cn(
        'relative flex min-h-57.5 min-w-0 flex-col items-start justify-between gap-5 overflow-hidden border-3 border-dashed border-placeholder p-5 md:p-6.5',
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="absolute right-0 bottom-0 h-[70%] max-w-[60%] fill-muted"
      >
        <circle cx="50" cy="50" r="50" />
      </svg>
      <div className="relative">
        <h2 className="text-2xl leading-tight md:text-[1.75rem]">{title}</h2>
        <p className="mt-1.5 max-w-[40ch] text-[1.0625rem]">{children}</p>
      </div>
      {action && <div className="relative">{action}</div>}
    </section>
  )
}
