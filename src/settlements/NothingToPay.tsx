import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

type NothingToPayProps = {
  title: string
  link: { to: string; label: string }
  /** Took the form's place after trying to save it. */
  isAnswer?: boolean
  children: ReactNode
}

/** In place of a form that can't be used, with where to go instead. */
export function NothingToPay({
  title,
  link,
  isAnswer = false,
  children,
}: NothingToPayProps) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Notice
        role={isAnswer ? 'alert' : undefined}
        action={
          <Button asChild variant="outline">
            <Link to={link.to} replace>
              {link.label}
            </Link>
          </Button>
        }
      >
        {children}
      </Notice>
    </>
  )
}
