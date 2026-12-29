import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'

export function SideLoading({ label }: { label: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="grid animate-waiting gap-1 p-4">
        <div className="h-13 bg-settled" />
        <div className="h-13 bg-settled" />
        <div className="h-13 bg-settled" />
      </div>
    </div>
  )
}

type SideErrorProps = { error: Error; what: string; onRetry: () => void }

export function SideError({ error, what, onRetry }: SideErrorProps) {
  return (
    <div role="alert" className="grid justify-items-start gap-3 p-4">
      <p>
        Couldn’t load {what}.
        <ErrorReference error={error} />
      </p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
