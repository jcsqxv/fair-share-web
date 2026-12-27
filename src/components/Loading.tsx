/** Blocks standing in for the ones that are on their way. */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="px-5 py-6 md:px-10">
      <p className="text-muted-foreground">{label}</p>
      <div aria-hidden="true">
        <div className="mt-3 mb-6.5 h-12 w-[min(18.75rem,70%)] bg-settled" />
        <div className="mb-6.5 h-50 bg-settled" />
        <div className="mb-1 h-16 bg-settled" />
        <div className="mb-1 h-16 bg-settled" />
        <div className="h-16 bg-settled" />
      </div>
    </div>
  )
}
