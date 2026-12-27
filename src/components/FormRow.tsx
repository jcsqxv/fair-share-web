import { useId, useState, type ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'

type FormRowProps = {
  label: string
  /** What it's set to, in a few words. */
  value: string
  /** Opens it, for a mistake inside. */
  hasProblem?: boolean
  children: ReactNode
}

/** A part of a form that is fine as it is. It opens to be changed. */
export function FormRow({
  label,
  value,
  hasProblem = false,
  children,
}: FormRowProps) {
  const id = useId()
  const [wasOpened, setOpened] = useState(false)
  const isOpen = wasOpened || hasProblem
  return (
    <div className="border-t last:border-b">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setOpened(!isOpen)}
        className="flex min-h-16 w-full cursor-pointer items-center gap-3.5 py-1.5 text-left hover:bg-muted"
      >
        <span className="w-24 shrink-0 text-muted-foreground">{label}</span>{' '}
        <span className="min-w-0 flex-1 truncate text-lg font-medium">
          {value}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div id={id} hidden={!isOpen} className="pb-5">
        {children}
      </div>
    </div>
  )
}
