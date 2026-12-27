import type { components } from '@/api/schema'

type Status = components['schemas']['SettlementDTO']['status']

type Sides = {
  /** Their names, or "you". */
  payer: string
  recipient: string
  youPaid: boolean
  youReceive: boolean
}

/** How a payment stands, as the person sees it. */
export function describePayment(
  status: Status,
  { payer, recipient, youPaid, youReceive }: Sides,
): string {
  switch (status) {
    case 'PENDING':
      return youReceive
        ? `Did this arrive from ${payer}?`
        : `Waiting for ${recipient} to check`
    case 'DISPUTED':
      return youReceive
        ? 'You said this didn’t arrive'
        : `${recipient} says this didn’t arrive`
    case 'CONFIRMED':
      return `${youPaid ? 'You' : payer} paid ${recipient}`
    case 'CANCELLED':
      return 'This payment was cancelled'
  }
}
