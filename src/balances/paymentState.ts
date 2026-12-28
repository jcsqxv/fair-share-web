import type { components } from '@/api/schema'
import { formatBalance } from '@/money/money'

type Settlement = components['schemas']['SettlementDTO']

/** How a payment of the plan stands, and what the person can do about it. */
export type PaymentState = {
  label: string
  tone: 'other' | 'waiting' | 'problem'
  action?: 'Pay' | 'Check' | 'Fix' | undefined
}

type Planned = {
  /** What is left to pay, above 0. */
  amount: number
  currency: string
  /** The payment still open for it, if any. */
  payment: Settlement | undefined
  youPay: boolean
  youReceive: boolean
  /** False in an archived group, where nothing can be paid or answered. */
  canChange: boolean
}

export function paymentState({
  amount,
  currency,
  payment,
  youPay,
  youReceive,
  canChange,
}: Planned): PaymentState {
  if (!payment) {
    return youPay
      ? {
          label: 'You haven’t paid',
          tone: 'other',
          action: canChange ? 'Pay' : undefined,
        }
      : { label: 'Not paid', tone: 'other' }
  }
  if (payment.status === 'DISPUTED') {
    return {
      label: 'Didn’t arrive',
      tone: 'problem',
      action: youPay && canChange ? 'Fix' : undefined,
    }
  }
  const isAll = payment.amount === amount
  const paid = formatBalance(payment.amount, currency)
  if (youPay) {
    return {
      label: isAll
        ? 'Waiting for an answer'
        : `You paid ${paid}, waiting for an answer`,
      tone: 'waiting',
    }
  }
  return {
    label: isAll ? 'Says it’s paid' : `Says ${paid} is paid`,
    tone: 'waiting',
    action: youReceive && canChange ? 'Check' : undefined,
  }
}
