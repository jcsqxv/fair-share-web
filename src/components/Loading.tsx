type LoadingProps = {
  /** Only for screen readers: the blocks say it to everyone else. */
  label?: string
}

/** Blocks standing in for the ones that are on their way. */
export function Loading({ label = 'Loading…' }: LoadingProps) {
  return (
    <div className="px-5 py-6 md:px-10">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true">
        <div className="animate-waiting">
          <div className="mb-6.5 h-12 w-[min(18.75rem,70%)] bg-settled" />
          <div className="mb-6.5 h-50 bg-settled" />
          <div className="mb-1 h-16 bg-settled" />
          <div className="mb-1 h-16 bg-settled" />
          <div className="h-16 bg-settled" />
        </div>
        <p className="mt-6.5 animate-appear-late text-muted-foreground">
          Still loading. Your connection may be slow.
        </p>
      </div>
    </div>
  )
}
