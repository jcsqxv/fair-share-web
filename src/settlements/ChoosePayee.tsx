import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { PageTitle } from '@/components/PageTitle'
import { Avatar } from '@/components/ui/avatar'
import { formatMoney } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import type { Payee } from './usePayee'

type ChoosePayeeProps = {
  everyone: readonly Payee[]
  shapes: ReadonlyMap<string, Shape>
  currency: string
}

/** Whom the payment went to, for when no block or payment led here. */
export function ChoosePayee({ everyone, shapes, currency }: ChoosePayeeProps) {
  useHidden()
  return (
    <>
      <PageTitle>Who did you pay?</PageTitle>
      <ul className="mx-5 border-t md:mx-10">
        {everyone.map(({ userId, name, planned, most }) => (
          <li key={userId} className="border-b">
            <Link
              to={`?to=${userId}`}
              replace
              className="flex min-h-18 items-center gap-3.5 py-2 hover:bg-muted"
            >
              <Avatar shape={shapes.get(userId)} tone="other" />
              <span className="min-w-0 flex-1 text-lg font-medium wrap-anywhere">
                {name}
              </span>{' '}
              <span className="text-right">
                {planned > 0 ? 'You owe' : 'Up to'}{' '}
                <span className="font-medium">
                  {heard(
                    formatMoney(
                      planned > 0 ? Math.min(planned, most) : most,
                      currency,
                    ),
                  )}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
