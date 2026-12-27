import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { BlockAmount } from '@/money/BlockAmount'
import type { Draft, Person, Sums } from './draft'
import { describeOutcome } from './outcome'

type SavePanelProps = {
  draft: Draft
  people: readonly Person[]
  sums: Sums
  shape: Shape | undefined
  saveLabel: string
  isSaving: boolean
}

/**
 * What saving does, with the button to save. Beside the form, or on a phone a
 * bar at the bottom of the screen, with the details above it.
 */
export function SavePanel({
  draft,
  people,
  sums,
  shape,
  saveLabel,
  isSaving,
}: SavePanelProps) {
  const { label, amount, note, told } = describeOutcome(draft, people, sums)
  const changes = !sums.problem && note
  return (
    <section
      aria-label="What saving does"
      className="overflow-hidden max-md:contents md:sticky md:top-24 md:flex md:min-w-75 md:flex-1 md:flex-col md:block-you md:p-7"
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className="absolute right-0 bottom-0 h-full max-w-full fill-you-shape max-md:hidden"
        />
      )}
      <p className="relative leading-snug md:order-2 md:mt-3.5 md:text-[1.0625rem] md:font-medium">
        {note}
        {changes && (
          <span className="md:mt-2 md:block">
            {' '}
            It counts as soon as you save it. {told}
          </span>
        )}
      </p>
      <div className="max-md:sticky max-md:bottom-0 max-md:z-5 max-md:-mx-5 max-md:flex max-md:items-center max-md:justify-between max-md:gap-3.5 max-md:border-t-4 max-md:border-foreground max-md:bg-background max-md:px-5 max-md:py-3 md:contents">
        <div className="relative min-w-0 flex-1 md:order-1 md:flex-none">
          <p role="status" className="leading-tight font-bold md:text-xl">
            {label}
          </p>
          <div className="mt-1 md:mt-6.5">
            <BlockAmount
              minorUnits={amount}
              currency={draft.currency}
              size="small"
            />
          </div>
        </div>
        <Button
          type="submit"
          disabled={isSaving || sums.problem !== undefined}
          className="relative md:order-3 md:mt-5.5 md:min-h-14 md:w-full md:bg-white md:text-lg md:text-ink md:hover:bg-white/85 md:disabled:bg-disabled md:disabled:text-disabled-foreground"
        >
          {isSaving ? 'Saving…' : saveLabel}
        </Button>
      </div>
    </section>
  )
}
