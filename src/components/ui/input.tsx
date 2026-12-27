import type { ComponentProps } from 'react'
import { cn } from 'cn'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn(
        'h-13.5 w-full min-w-0 appearance-none border-b-3 border-input bg-muted px-4 text-[1.0625rem] placeholder:text-muted-foreground aria-invalid:field-problem disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground',
        className,
      )}
      {...props}
    />
  )
}
