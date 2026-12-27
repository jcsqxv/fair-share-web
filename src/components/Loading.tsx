/** Blocks standing in for the ones that are on their way. */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status">
      <div aria-hidden="true" className="flex flex-wrap gap-1">
        {['bg-settled', 'bg-muted', 'bg-muted', 'bg-settled'].map(
          (color, index) => (
            <div
              key={index}
              className={`h-44 grow basis-full md:h-77.5 md:basis-[calc(50%-2px)] ${color}`}
            />
          ),
        )}
      </div>
      <p className="px-5 py-5 text-[1.0625rem] text-muted-foreground md:px-10">
        {label}
      </p>
    </div>
  )
}
