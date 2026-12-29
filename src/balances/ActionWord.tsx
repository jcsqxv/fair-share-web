import { ChevronRightIcon } from 'lucide-react'

/** What pressing a whole block does, in a word. */
export function ActionWord({
  children,
  spoken,
}: {
  children: string
  /** What a screen reader adds to the word. */
  spoken?: string | undefined
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.75 leading-snug font-bold text-ink md:text-md">
      {children}
      {spoken && (
        <>
          {' '}
          <span className="sr-only">{spoken}</span>
        </>
      )}
      <ChevronRightIcon
        aria-hidden="true"
        strokeWidth={2.75}
        className="nudges size-4.5"
      />
    </span>
  )
}
