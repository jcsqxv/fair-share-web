import type { ReactNode } from 'react'
import { cn } from 'cn'

type SplitPageProps = {
  /** Drawn at the bottom of its half, and above the text on a phone. */
  art: ReactNode
  artClassName: string
  children: ReactNode
}

/** Text on one half of the page and a large drawing on the other. */
export function SplitPage({ art, artClassName, children }: SplitPageProps) {
  return (
    <div className="flex flex-1 flex-col-reverse justify-end md:flex-row md:justify-start">
      <div className="flex min-w-0 flex-1 flex-col justify-end px-5 pt-7 pb-10 md:p-10">
        {children}
      </div>
      <div
        className={cn(
          'flex shrink-0 items-end overflow-hidden max-md:max-h-[50svh] md:w-[min(100svh,54%)]',
          artClassName,
        )}
      >
        {art}
      </div>
    </div>
  )
}
