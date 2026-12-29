import type { components } from '@/api/schema'
import { whoPaid } from '@/expenses/whoPaid'
import { decimalsOf } from '@/money/decimals'
import { formatMoney } from '@/money/money'

type Expense = components['schemas']['ExpenseDetailDTO']

/** Something to send in a chat, which the link comes at the end of. */
export type Message = { text: string; link: string }

export const wholeText = ({ text, link }: Message) => `${text} ${link}`

/** With a plain space, as it leaves the app. Nothing if it can't be read. */
const money = (amount: number, currency: string) =>
  decimalsOf(currency) === undefined
    ? undefined
    : formatMoney(amount, currency).replaceAll('\u00A0', ' ')

/**
 * Only what these fields say goes out. It must never tell anyone's share, as
 * the person can send it to somebody outside the group.
 */
export function expenseMessage(
  {
    id,
    groupId,
    title,
    originalAmount,
    originalCurrency,
    payers,
  }: Pick<
    Expense,
    | 'id'
    | 'groupId'
    | 'title'
    | 'originalAmount'
    | 'originalCurrency'
    | 'payers'
  >,
  groupName: string,
  /** The name for everyone, never "you". */
  nameOf: (userId: string, fullName: string) => string,
): Message {
  const what = [title, money(originalAmount, originalCurrency)]
    .filter(Boolean)
    .join(', ')
  return {
    text: `${what}, in ${groupName}. ${whoPaid(payers, undefined, nameOf)}. See your share on FairShare:`,
    link: `${window.location.origin}/groups/${groupId}/expenses/${id}`,
  }
}

type Debt = {
  groupId: string
  groupName: string
  amount: number
  currency: string
  payerName: string
  /** Whom they owe, which is the person who sends it. */
  recipientId: string
}

export function askMessage({
  groupId,
  groupName,
  amount,
  currency,
  payerName,
  recipientId,
}: Debt): Message {
  return {
    text: `Hi ${payerName}, you owe me ${money(amount, currency) ?? 'money'} in ${groupName}. You can see it and pay me back here:`,
    link: `${window.location.origin}/groups/${groupId}/settle?to=${recipientId}`,
  }
}
