import { expect, it } from 'vitest'

import { forgetDecimals } from '@/money/decimals'
import {
  ama,
  esi,
  expenseDetail,
  group,
  kofi,
  objection,
  photoBy,
  yaw,
} from '@/test/data'
import { whatsAppUrl } from '@/phone/whatsApp'
import { askMessage, expenseMessage, wholeText } from './messages'

const firstName = (_: string, name: string) => name.split(' ')[0]!
const origin = window.location.origin

/** Shares that are easy to find, and everything else that must stay inside. */
const shared = (
  title: string,
  payers: (typeof ama)[],
  currency = 'GHS',
  amount = 30000,
) => {
  const part = amount / payers.length
  return expenseDetail(title, {
    id: 'expense',
    amount,
    currency,
    exchangeRate: 11.25,
    notes: 'SECRET note',
    paid: payers.map((one) => [one, part, 77777]),
    shares: [
      [ama, 12345, 54321],
      [kofi, 11111, 22222],
      [esi, 6544, 65440],
    ],
    photos: [photoBy(kofi, 'SECRET-photo')],
    objections: [objection(esi, 'SECRET objection')],
    commentCount: 1,
  })
}

it.each([
  [
    'one payer',
    shared('Groceries', [ama]),
    'Flat 4B',
    'Groceries, GHS 300.00, in Flat 4B. Ama paid.',
  ],
  [
    'two payers',
    shared('Groceries', [ama, kofi]),
    'Flat 4B',
    'Groceries, GHS 300.00, in Flat 4B. Ama and Kofi paid.',
  ],
  [
    'three payers',
    shared('Groceries', [ama, kofi, esi]),
    'Flat 4B',
    'Groceries, GHS 300.00, in Flat 4B. Ama and 2 others paid.',
  ],
  [
    'someone who left',
    shared('Groceries', [yaw]),
    'Flat 4B',
    'Groceries, GHS 300.00, in Flat 4B. Yaw paid.',
  ],
  [
    'another currency',
    shared('Drinks', [kofi], 'USD', 123456),
    'Flat 4B',
    'Drinks, USD 1,234.56, in Flat 4B. Kofi paid.',
  ],
  [
    'no decimals',
    shared('Sushi', [kofi], 'JPY', 4500),
    'Flat 4B',
    'Sushi, JPY 4,500, in Flat 4B. Kofi paid.',
  ],
  [
    'three decimals',
    shared('Hotel', [kofi], 'KWD', 45500),
    'Flat 4B',
    'Hotel, KWD 45.500, in Flat 4B. Kofi paid.',
  ],
  [
    'a currency the API didn’t list',
    shared('Hotel', [kofi], 'XXX', 45500),
    'Flat 4B',
    'Hotel, in Flat 4B. Kofi paid.',
  ],
  [
    'characters that matter in an address',
    shared('Fish & chips #2', [kofi]),
    '50% off? A+B=C',
    'Fish & chips #2, GHS 300.00, in 50% off? A+B=C. Kofi paid.',
  ],
])(
  'shares an expense with %s, and nobody’s share',
  (_, expense, name, says) => {
    const message = expenseMessage(expense, name, firstName)
    const text = wholeText(message)
    expect(text).toBe(
      `${says} See your share on FairShare: ${origin}/groups/${group.id}/expenses/${expense.id}`,
    )
    expect(message.text).not.toMatch(/\byou\b/i)
    expect(message.text).not.toMatch(/SECRET/)
    const figures = message.text.replaceAll(/[.,]/g, '')
    expect(figures).not.toMatch(/12345(?!6)|54321|11111|22222|6544|77777/)
    // The whole of it arrives in WhatsApp.
    expect(new URL(whatsAppUrl(null, text)).searchParams.get('text')).toBe(text)
  },
)

it.each([
  ['Esi', 'Flat 4B', 9000, 'GHS', 'Hi Esi, you owe me GHS 90.00 in Flat 4B.'],
  ['Esi', 'Japan', 4500, 'JPY', 'Hi Esi, you owe me JPY 4,500 in Japan.'],
  ['Esi', 'Flat 4B', 1, 'XXX', 'Hi Esi, you owe me money in Flat 4B.'],
  [
    'Esi & Co #1',
    'R&D #4?',
    123456,
    'GHS',
    'Hi Esi & Co #1, you owe me GHS 1,234.56 in R&D #4?.',
  ],
])(
  'asks %s in %s for %i %s',
  (payerName, groupName, amount, currency, says) => {
    const text = wholeText(
      askMessage({
        groupId: group.id,
        groupName,
        amount,
        currency,
        payerName,
        recipientId: ama.userId,
      }),
    )
    expect(text).toBe(
      `${says} You can see it and pay me back here: ${origin}/groups/${group.id}/settle?to=${ama.userId}`,
    )
    const url = new URL(whatsAppUrl('+233 20 555 0178', text))
    expect(url.pathname).toBe('/233205550178')
    expect(url.searchParams.get('text')).toBe(text)
    expect(url.hash).toBe('')
  },
)

it('leaves an amount out while no currency is known', () => {
  localStorage.clear()
  forgetDecimals()
  const { text } = expenseMessage(
    shared('Groceries', [ama]),
    'Flat 4B',
    firstName,
  )
  expect(text).toMatch(/^Groceries, in Flat 4B\. Ama paid\./)
})
