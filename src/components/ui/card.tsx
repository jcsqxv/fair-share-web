import type { ComponentProps } from 'react'
import { cn } from 'cn'

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      data-slot="card"
      className={cn(
        'flex min-w-0 flex-col gap-4.5 bg-muted p-5 text-foreground md:p-7',
        className,
      )}
      {...props}
    />
  )
}

export function CardTitle({ className, ...props }: ComponentProps<'h2'>) {
  return (
    <h2
      data-slot="card-title"
      className={cn('text-[min(1.75rem,9vw)] leading-tight', className)}
      {...props}
    />
  )
}
