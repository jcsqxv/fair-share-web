import { Button } from '@/components/ui/button'
import { AmountBlock } from '@/money/AmountBlock'
import { formatAmount } from '@/money/money'

type PayAmountProps = {
  label: string
  value: string
  onValueChange: (value: string) => void
  currency: string
  help: string
  error: string | undefined
  /** An amount that would be accepted, to put in its place. */
  offer: number | undefined
  onOffer: (amount: number) => void
}

/** The amount of a payment, with a button for one that would be accepted. */
export function PayAmount({
  currency,
  offer,
  onOffer,
  ...field
}: PayAmountProps) {
  return (
    <AmountBlock {...field} tone="other" currency={currency}>
      {offer !== undefined && (
        <Button
          type="button"
          variant="outline"
          className="mt-3"
          onClick={() => onOffer(offer)}
        >
          Use {formatAmount(offer, currency)}
        </Button>
      )}
    </AmountBlock>
  )
}
