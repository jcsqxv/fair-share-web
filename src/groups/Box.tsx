import type { ReactNode } from 'react'

/** Why something can't be done, in place of its button. */
export function Box({ children }: { children: ReactNode }) {
  return (
    <div className="bg-muted px-4 py-3 leading-snug wrap-anywhere">
      {children}
    </div>
  )
}
