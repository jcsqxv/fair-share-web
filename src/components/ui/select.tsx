import type { ComponentProps } from 'react'
import { cn } from 'cn'
import { ChevronDownIcon } from 'lucide-react'

/** The browser's own select, which phones show as their native picker. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        className={cn(
          'h-[max(--spacing(13.5),2.25em)] w-full min-w-0 appearance-none border-b-3 border-input bg-muted pr-11 pl-4 text-[max(16px,var(--text-md))] aria-invalid:field-problem disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground',
          className,
        )}
        {...props}
      />
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2"
      />
    </div>
  )
}
