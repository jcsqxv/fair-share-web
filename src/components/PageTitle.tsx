import type { ReactNode } from 'react'

type PageTitleProps = {
  children: ReactNode
  /** What belongs under the title. */
  detail?: ReactNode
  /** Buttons beside the title, or below it on a phone. */
  actions?: ReactNode
}

export function PageTitle({ children, detail, actions }: PageTitleProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 px-5 py-4 md:flex-nowrap [&:has(+nav)]:pb-1.5 md:[&:has(+nav)]:pb-2 md:px-10 md:py-6.5 md:[header:has(nav)+main_&]:pt-2.5">
      <div className="min-w-0">
        <h1 className="text-4xl leading-[1.05] tracking-[-0.04em] wrap-anywhere md:text-[3.25rem]">
          {children}
        </h1>
        {detail && (
          <div className="mt-2 text-muted-foreground md:text-[1.0625rem]">
            {detail}
          </div>
        )}
      </div>
      {actions && <div className="max-w-full shrink-0 md:pt-1">{actions}</div>}
    </div>
  )
}
