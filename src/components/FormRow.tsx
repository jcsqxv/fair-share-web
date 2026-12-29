import { useId, useState, type ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'

type FormRowProps = {
  label: string
  /** What it's set to, in a few words. */
  value: string
  /** Pictures after the value. They go when there is no room. */
  art?: ReactNode
  /** Opens it, for a mistake inside. */
  hasProblem?: boolean
  /** Turns the whole row red, for when no single field is to blame. */
  isRed?: boolean
  /** A line under the row, before what opens. */
  hint?: ReactNode
  onOpen?: () => void
  children: ReactNode
}

/** A part of a form that is fine as it is. It opens to be changed. */
export function FormRow({
  label,
  value,
  art,
  hasProblem = false,
  isRed = false,
  hint,
  onOpen,
  children,
}: FormRowProps) {
  const id = useId()
  const [isOpen, setOpen] = useState(false)
  // It stays open once the mistake is gone, as someone is still typing there.
  if (hasProblem && !isOpen) setOpen(true)
  return (
    <div
      data-problem={isRed || undefined}
      className={`border-t last:border-b ${isRed ? 'block-problem pl-5' : ''}`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => {
          if (!isOpen) onOpen?.()
          setOpen(!isOpen)
        }}
        className={`flex min-h-16 w-full cursor-pointer items-center gap-3.5 py-1.5 text-left text-ink ${isRed ? '' : 'hover:bg-muted'}`}
      >
        {/* Under each other once the text is too large for one line. */}
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5">
          <span className="min-w-24 text-muted-foreground">{label}</span>{' '}
          <span className="flex h-[max(--spacing(7),1.5556em)] min-w-0 flex-[1_1_7rem] flex-wrap items-center gap-x-2.5 overflow-hidden text-[min(var(--text-lg),7vw)] leading-[1.5556] font-medium">
            <span className="min-h-full max-w-full content-center truncate">
              {value}
            </span>
            {art}
          </span>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {hint}
      <div
        id={id}
        hidden={!isOpen}
        // On red too, only what is wrong is red.
        className="pb-5 text-ink [--foreground:var(--ink)]"
      >
        {children}
      </div>
    </div>
  )
}
