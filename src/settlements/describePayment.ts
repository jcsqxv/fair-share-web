import type { components } from '@/api/schema'
import { formatMoney } from '@/money/money'

type Payment = components['schemas']['SettlementDTO']

type Sides = {
  /** Their names, or "you". */
  payer: string
  recipient: string
  youPaid: boolean
  youReceive: boolean
}

/** How a payment stands, as the person sees it. */
export function describePayment(
  { status }: Pick<Payment, 'status'>,
  { payer, recipient, youPaid, youReceive }: Sides,
): string {
  const whose = youPaid ? 'your' : `${payer}’s`
  switch (status) {
    case 'PENDING':
      return youReceive
        ? `Did this arrive from ${payer}?`
        : `${recipient} hasn’t confirmed ${whose} payment yet`
    case 'DISPUTED':
      return youReceive
        ? `You said ${whose} payment didn’t arrive`
        : `${recipient} says ${whose} payment didn’t arrive`
    case 'CONFIRMED':
      return `${youPaid ? 'You' : payer} paid ${recipient}`
    case 'CANCELLED':
      return `${youPaid ? 'You' : payer} cancelled this payment`
  }
}

/** A payment nobody has answered yet, such as "Kofi’s payment of GHS 50.00 to you isn’t confirmed yet". */
export function describeWaiting(
  { payer, recipient, amount, currency }: Payment,
  you: string | undefined,
  nameOf: (userId: string, fullName: string) => string,
): string {
  const whose =
    payer.id === you ? 'your' : `${nameOf(payer.id, payer.displayName)}’s`
  return `${whose} payment of ${formatMoney(amount, currency)} to ${nameOf(recipient.id, recipient.displayName)} isn’t confirmed yet`
}
