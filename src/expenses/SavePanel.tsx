import { Button } from '@/components/ui/button'
import { BlockAmount } from '@/money/BlockAmount'
import { shownAmount } from '@/money/money'
import type { Draft, Person, Sums } from './draft'
import { describeOutcome } from './outcome'

type SavePanelProps = {
  draft: Draft
  people: readonly Person[]
  sums: Sums
  saveLabel: string
  isSaving: boolean
}

const tones = {
  you: ['md:block-you', 'max-md:block-you'],
  other: ['md:block-other', 'max-md:block-other'],
  settled: ['md:bg-settled', 'max-md:bg-settled'],
}

/**
 * What saving does, with the button to save. Beside the form, or on a phone
 * below it, with the button in a bar at the bottom of the screen.
 */
export function SavePanel({
  draft,
  people,
  sums,
  saveLabel,
  isSaving,
}: SavePanelProps) {
  const { label, amount, note, tone } = describeOutcome(draft, people, sums)
  const [beside, below] = tones[tone]
  return (
    <section
      aria-label="What saving does"
      className={`max-md:contents md:sticky md:top-24 md:p-6 ${beside}`}
    >
      <div className={`max-md:min-h-50 max-md:p-6 ${below}`}>
        <p className="text-[min(1.1875rem,8.5vw)] leading-tight font-medium">
          {label}
        </p>
        {amount !== undefined && (
          <div className="mt-2">
            <BlockAmount
              isShown
              minorUnits={amount}
              currency={draft.currency}
              size="person"
            />
          </div>
        )}
        <p className="mt-3 md:min-h-12">{note}</p>
      </div>
      <div className="max-md:sticky max-md:bottom-0 max-md:z-5 max-md:-mx-5 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-3.5 max-md:border-t-3 max-md:border-ink max-md:bg-background max-md:px-5 max-md:py-3 md:contents">
        <p
          aria-hidden="true"
          className="min-w-0 flex-[1_1_7rem] text-[clamp(0.8125rem,4vw,1rem)] leading-tight wrap-anywhere md:hidden"
        >
          {label}
          {amount !== undefined && (
            <span className="block">
              {draft.currency} {shownAmount(amount, draft.currency)}
            </span>
          )}
        </p>
        <Button
          type="submit"
          disabled={isSaving}
          className="min-h-14 max-md:px-4 md:mt-5 md:w-full"
        >
          {isSaving ? 'Saving…' : saveLabel}
        </Button>
      </div>
    </section>
  )
}
