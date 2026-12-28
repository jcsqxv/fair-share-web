import type { ComponentProps } from 'react'
import { cn } from 'cn'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn(
        'h-[max(--spacing(13.5),2.25em)] w-full min-w-0 appearance-none border-b-3 border-input bg-muted px-4 text-[max(16px,var(--text-md))] placeholder:text-muted-foreground aria-invalid:field-problem disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground',
        className,
      )}
      {...props}
    />
  )
}
