import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'

import { Avatar } from '@/components/ui/avatar'
import { isLongAmount } from '@/money/isLongAmount'
import { heard } from '@/money/heard'

type EntryRowProps = {
  to: string
  avatar: Pick<ComponentProps<typeof Avatar>, 'shape' | 'tone'>
  title: ReactNode
  detail: ReactNode
  amount: string
  /** Whether a phone has no room for it beside the title. */
  isLong?: boolean
  /** Lights up for a moment. */
  isNew?: boolean
  /** Under the amount. */
  children?: ReactNode
}

/** One of a list, such as an expense, leading to its page. */
export function EntryRow({
  to,
  avatar,
  title,
  detail,
  amount,
  isLong = isLongAmount(amount),
  isNew = false,
  children,
}: EntryRowProps) {
  return (
    <li className={`border-t ${isNew ? 'lit-up' : ''}`}>
      <Link
        to={to}
        className="flex min-h-19 pressable items-center gap-x-4 gap-y-1.5 py-2.5 flex-wrap"
      >
        <Avatar {...avatar} className="size-11" />
        <span className="min-w-0 flex-1 wrap-anywhere basis-[3.5rem]">
          <span className="block text-lg leading-[1.3] font-medium">
            {heard(title)}
          </span>{' '}
          <span className="block text-muted-foreground">{heard(detail)}</span>
        </span>{' '}
        <span
          className={`ml-auto max-w-full shrink-0 text-right wrap-anywhere ${isLong ? 'max-md:basis-full max-md:pl-15 max-md:text-left' : ''}`}
        >
          <span className="block text-xl leading-[1.3] font-medium wrap-anywhere">
            {heard(amount)}
          </span>{' '}
          {children}
        </span>
      </Link>
    </li>
  )
}
