import type { ComponentProps } from 'react'
import { cn } from 'cn'

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      data-slot="card"
      className={cn(
        'flex min-w-0 flex-col gap-4.5 rounded-xl border bg-card p-4.5 text-card-foreground sm:p-6',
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
      className={cn('text-xl leading-tight', className)}
      {...props}
    />
  )
}
