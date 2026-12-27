import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { PhotoViewer } from '@/components/PhotoViewer'
import { Section } from '@/components/Section'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { formatAmount, formatMoney } from '@/money/money'
import type { Person } from './draft'
import { PhotoControls } from './PhotoControls'

type Expense = components['schemas']['ExpenseDetailDTO']

type ExpensePayersProps = {
  expense: Expense
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  canChangeProof: (payerId: string) => boolean
  /** Loads the expense again, with new links. */
  onReload: () => Promise<Expense | undefined>
}

/** What each payer paid, with a photo to prove it if they added one. */
export function ExpensePayers({
  expense,
  people,
  shapes,
  canChangeProof,
  onReload,
}: ExpensePayersProps) {
  const { groupId, id: expenseId, payers, groupAmount, groupCurrency } = expense
  return (
    <Section
      title={
        payers.length === 1
          ? 'Paid by'
          : `${payers.length} people paid ${formatMoney(groupAmount, groupCurrency)}`
      }
    >
      <ul>
        {people.map(({ userId, name, isYou, left }) => {
          const payer = payers.find((one) => one.userId === userId)
          if (!payer) return null
          const { proofUrl } = payer
          const proof = isYou ? 'your proof' : `${name}’s proof`
          return (
            <li
              key={userId}
              className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t py-3.5"
            >
              <Avatar
                shape={shapes.get(userId)}
                tone={isYou ? 'you' : 'other'}
                className="size-11"
              />
              <span className="min-w-0 flex-[1_1_7rem] text-lg leading-tight font-medium wrap-anywhere">
                {left ? `${name} (left)` : name}
                <span className="block text-[0.9375rem] font-normal text-muted-foreground">
                  {proofUrl ? 'With proof' : 'No proof added'}
                </span>
              </span>
              <span className="text-[1.1875rem] font-medium md:text-[1.375rem]">
                {formatAmount(payer.groupAmount, groupCurrency)}
              </span>
              <PhotoControls
                className="max-md:basis-full"
                of={{ groupId, expenseId, payerId: userId }}
                hasPhoto={Boolean(proofUrl)}
                canChange={canChangeProof(userId)}
                addLabel="Add proof"
                addName={`Add proof for ${isYou ? 'your payment' : name}`}
                what={proof}
                onReload={() => void onReload()}
              >
                {proofUrl && (
                  <PhotoViewer
                    title={
                      isYou
                        ? 'Your proof of payment'
                        : `Proof of payment from ${name}`
                    }
                    url={proofUrl}
                    onExpired={async () =>
                      (await onReload())?.payers.find(
                        (one) => one.userId === userId,
                      )?.proofUrl
                    }
                    trigger={
                      <Button variant="outline" aria-label={`See ${proof}`}>
                        See proof
                      </Button>
                    }
                  />
                )}
              </PhotoControls>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
