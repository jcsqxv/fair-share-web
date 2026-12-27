import { useId, type ReactNode } from 'react'

type SectionProps = {
  title: ReactNode
  className?: string
  children: ReactNode
}

/** A part of a page, named by its heading. */
export function Section({ title, className, children }: SectionProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="mb-4 text-2xl leading-tight md:text-[1.75rem]">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** Facts under each other, with the value on the right. */
export function Facts({ children }: { children: ReactNode }) {
  return <dl className="text-[1.0625rem]">{children}</dl>
}

export function Fact({
  term,
  children,
}: {
  term: string
  children: ReactNode
}) {
  return (
    <div className="flex justify-between gap-5 border-t py-3">
      <dt className="min-w-20 wrap-anywhere text-muted-foreground">{term}</dt>
      <dd className="min-w-0 text-right font-medium wrap-anywhere">
        {children}
      </dd>
    </div>
  )
}
