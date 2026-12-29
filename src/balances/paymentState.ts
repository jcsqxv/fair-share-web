import type { components } from '@/api/schema'
import { formatBalance } from '@/money/money'

type Settlement = components['schemas']['SettlementDTO']

/** How the open payment for a balance stands, and what the person can do. */
export type PaymentState = {
  /** Under who owes whom. Missing without an open payment. */
  label?: string | undefined
  tone: 'other' | 'waiting' | 'problem'
  action?: 'Pay' | 'Check' | 'Fix' | undefined
}

type Planned = {
  /** What is left to pay, above 0. */
  amount: number
  currency: string
  /** The payment still open for it, if any. */
  payment: Settlement | undefined
  /** Their names. The one that is the person isn't used. */
  payer: string
  recipient: string
  youPay: boolean
  youReceive: boolean
  /** False in an archived group, where nothing can be paid. */
  canChange: boolean
}

export function paymentState({
  amount,
  currency,
  payment,
  payer,
  recipient,
  youPay,
  youReceive,
  canChange,
}: Planned): PaymentState {
  if (!payment) {
    return { tone: 'other', action: youPay && canChange ? 'Pay' : undefined }
  }
  const isAll = payment.amount === amount
  const paid = formatBalance(payment.amount, currency)
  if (payment.status === 'DISPUTED') {
    const whose = youPay ? 'your' : youReceive ? 'Their' : `${payer}’s`
    const missing = `${whose} payment ${isAll ? '' : `of ${paid} `}didn’t arrive`
    return {
      label: youReceive ? missing : `${recipient} says ${missing}`,
      tone: 'problem',
      action: payment.canSendProof ? 'Fix' : undefined,
    }
  }
  const part = payment.amount < amount ? `${paid} of it` : paid
  return {
    label: youPay
      ? `You’ve paid${isAll ? '' : ` ${part}`}. ${recipient} hasn’t confirmed it yet`
      : `${payer} says ${isAll ? 'it’s' : `${part} is`} paid`,
    tone: 'waiting',
    action: payment.canConfirm ? 'Check' : undefined,
  }
}
