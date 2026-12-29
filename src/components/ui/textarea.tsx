import type { ComponentProps } from 'react'
import { cn } from 'cn'

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      rows={3}
      className={cn(
        'block w-full min-w-0 border-b-3 border-input bg-muted px-4 py-3.5 text-[max(16px,var(--text-md))] leading-snug placeholder:text-muted-foreground aria-invalid:field-problem disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground',
        className,
      )}
      {...props}
    />
  )
}
