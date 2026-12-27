import { ChevronRightIcon } from 'lucide-react'

/** What pressing a whole block does, in a word. */
export function ActionWord({ children }: { children: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.75 leading-snug font-bold text-ink md:text-[1.0625rem]">
      {children}
      <ChevronRightIcon
        aria-hidden="true"
        strokeWidth={2.75}
        className="nudges size-4.5"
      />
    </span>
  )
}
