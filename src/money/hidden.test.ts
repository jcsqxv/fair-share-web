import { expect, it } from 'vitest'

import { areHidden, hideAmounts, hideIn, rereadHidden } from './hidden'
import { formatAmount, formatBalance, formatMoney, shownMoney } from './money'

it('keeps the choice, and takes over one made in another tab', () => {
  expect(areHidden()).toBe(false)
  hideAmounts(true)
  rereadHidden()
  expect(areHidden()).toBe(true)

  localStorage.removeItem('hide-amounts')
  window.dispatchEvent(new StorageEvent('storage', { key: 'hide-amounts' }))
  expect(areHidden()).toBe(false)
})

it('writes every amount as four asterisks, however long it is', () => {
  hideAmounts(true)
  for (const amount of [0, 5, -120_000, 1_000_000_000_000]) {
    expect(formatAmount(amount, 'GHS')).toBe('****')
    expect(formatBalance(amount, 'GHS')).toBe('****')
    expect(formatMoney(amount, 'GHS')).toBe('GHS\u00A0****')
  }
  expect(shownMoney(120_000, 'GHS')).toBe('GHS\u00A01,200.00')
  expect(formatAmount(5, 'ZZZ')).toBe('amount unavailable')
})

// Each kind of notification that has an amount, as the API writes it.
it.each([
  ['GHS 1,200.00', 'GHS ****'],
  [
    'GHS 1,200.00, from a recurring expense set up by Kofi',
    'GHS ****, from a recurring expense set up by Kofi',
  ],
  ['Now USD 0.50', 'Now USD ****'],
  ['It was JPY 1,200', 'It was JPY ****'],
  ['It’s KWD 1,234.567', 'It’s KWD ****'],
  ['Kofi says GHS 50.00 is paid', 'Kofi says GHS **** is paid'],
  [
    'Kofi sent new proof that GHS 1,200.00 is paid',
    'Kofi sent new proof that GHS **** is paid',
  ],
  [
    'Esi confirmed your payment of GHS 12,000,000.00',
    'Esi confirmed your payment of GHS ****',
  ],
  [
    'Esi says your EUR 62.40 didn’t arrive',
    'Esi says your EUR **** didn’t arrive',
  ],
  [
    'Kofi cancelled their payment of GHS 1.00',
    'Kofi cancelled their payment of GHS ****',
  ],
  ['You owe GHS 1,200.00 in Flat 4B', 'You owe GHS **** in Flat 4B'],
  ['You’re owed GHS 90.00 in Flat 4B', 'You’re owed GHS **** in Flat 4B'],
  [
    'Kofi commented on the payment of GHS 50.00 to you',
    'Kofi commented on the payment of GHS **** to you',
  ],
  [
    'Kofi and Esi commented on your payment of GHS 50.00',
    'Kofi and Esi commented on your payment of GHS ****',
  ],
  [
    'Kofi commented on a payment of GHS 50.00.',
    'Kofi commented on a payment of GHS ****.',
  ],
  [
    'In Flat 4B you owe GHS\u00A01,200.00; settle up first.',
    'In Flat 4B you owe GHS\u00A0****; settle up first.',
  ],
  // Cut off for being too long.
  ['a payment of GHS 1,2…', 'a payment of GHS ****…'],
  // Nothing to hide.
  ['Jude asked to join Flat 4B', 'Jude asked to join Flat 4B'],
  ['2 people on it aren’t in the group', '2 people on it aren’t in the group'],
])('hides the amounts in “%s”', (text, hidden) => {
  expect(hideIn(text)).toBe(text)
  hideAmounts(true)
  expect(hideIn(text)).toBe(hidden)
})
