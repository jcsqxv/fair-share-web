import type { ReactNode } from 'react'

type PlainPageProps = {
  title: string
  message: ReactNode
  /** Reads the title and message out as soon as they appear. */
  isAlert?: boolean
  /** The way on. */
  children: ReactNode
}

/** A page that only says something, such as why there is nothing to show. */
export function PlainPage({
  title,
  message,
  isAlert = false,
  children,
}: PlainPageProps) {
  return (
    <div className="max-w-180 px-5 pt-[clamp(2.25rem,7vw,5rem)] pb-12 md:px-10">
      <div role={isAlert ? 'alert' : undefined}>
        <h1 className="text-[clamp(min(2rem,12vw),5vw,3rem)] leading-[1.1] wrap-anywhere">
          {title}
        </h1>
        <p className="mt-3.5 mb-6.5 text-lg">{message}</p>
      </div>
      {children}
    </div>
  )
}
