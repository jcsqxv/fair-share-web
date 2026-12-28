import { ViewTransition, type ReactNode } from 'react'

import { whenPageStays } from '@/app/movement'

type SlidesProps = {
  /** For a row that can end up under another heading. */
  name?: string
  /** The row. Give this the key. */
  children: ReactNode
}

/** A row that slides to its new place when a list is filtered or sorted. */
export function Slides({ name, children }: SlidesProps) {
  return (
    <ViewTransition
      {...(name && { name })}
      default="none"
      update={whenPageStays('row')}
      share={whenPageStays('row')}
      enter={whenPageStays('row-in')}
      exit={whenPageStays('row-out')}
    >
      {children}
    </ViewTransition>
  )
}
