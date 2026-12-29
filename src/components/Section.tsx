import { heard } from '@/money/heard'
import { useId, type ReactNode, type Ref } from 'react'

type SectionProps = {
  /** For links that lead straight to it. */
  id?: string
  title: ReactNode
  /** For moving the focus to the heading. */
  titleRef?: Ref<HTMLHeadingElement>
  className?: string | undefined
  children: ReactNode
}

/** A part of a page, named by its heading. */
export function Section({
  id,
  title,
  titleRef,
  className,
  children,
}: SectionProps) {
  const titleId = useId()
  return (
    <section id={id} aria-labelledby={titleId} className={className}>
      <h2
        id={titleId}
        ref={titleRef}
        tabIndex={titleRef ? -1 : undefined}
        className="mb-4 text-2xl leading-tight wrap-anywhere outline-none md:text-[1.75rem]"
      >
        {heard(title)}
      </h2>
      {children}
    </section>
  )
}

/** Facts under each other, with the value on the right. */
export function Facts({ children }: { children: ReactNode }) {
  return <dl className="text-md">{children}</dl>
}

export function Fact({
  term,
  children,
}: {
  term: string
  children: ReactNode
}) {
  return (
    <div className="flex justify-between gap-x-5 border-t py-3 max-md:flex-wrap">
      <dt className="min-w-20 wrap-anywhere text-muted-foreground">
        {heard(term)}
      </dt>
      <dd className="min-w-0 text-right font-medium wrap-anywhere max-md:flex-[1_1_5rem]">
        {heard(children)}
      </dd>
    </div>
  )
}
