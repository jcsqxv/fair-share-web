import type { ReactNode } from 'react'

import { Card, CardTitle } from '@/components/ui/card'

type EmptyStateProps = {
  title: string
  /** What to do about it. */
  children: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <Card className="items-start">
      <CardTitle>{title}</CardTitle>
      <p className="text-muted-foreground">{children}</p>
      {action}
    </Card>
  )
}
