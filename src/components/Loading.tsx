import { cn } from 'cn'

/** Grey bars standing in for text that is on its way. */
export function Loading({
  label = 'Loading…',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div role="status" className={cn('flex flex-col gap-3', className)}>
      <span className="sr-only">{label}</span>
      {['w-3/5', 'w-11/12', 'w-3/4'].map((width) => (
        <div
          key={width}
          className={cn(
            'h-4 animate-pulse rounded-md bg-border motion-reduce:animate-none',
            width,
          )}
        />
      ))}
    </div>
  )
}
