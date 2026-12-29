import { describe, expect, it } from 'vitest'

import { ama, esi, kofi, payment } from '@/test/data'
import { paymentState } from './paymentState'

const people = { you: ama, Kofi: kofi, Esi: esi }
type Name = keyof typeof people

const between = (
  from: Name,
  to: Name,
  paid: number | undefined,
  status: 'PENDING' | 'DISPUTED' = 'PENDING',
) =>
  paymentState({
    amount: 50000,
    currency: 'GHS',
    payment:
      paid === undefined
        ? undefined
        : payment(people[from], people[to], { amount: paid, status }),
    payer: from,
    recipient: to,
    youPay: from === 'you',
    youReceive: to === 'you',
    canChange: true,
  })

describe('a balance of 500', () => {
  it.each([
    ['you', 'Kofi', undefined, 'PENDING', undefined, 'Pay'],
    ['Kofi', 'you', undefined, 'PENDING', undefined, undefined],
    ['Kofi', 'Esi', undefined, 'PENDING', undefined, undefined],

    ['Kofi', 'you', 50000, 'PENDING', 'Kofi says it’s paid', 'Check'],
    ['Kofi', 'you', 20000, 'PENDING', 'Kofi says 200 of it is paid', 'Check'],
    ['Kofi', 'you', 60050, 'PENDING', 'Kofi says 600.50 is paid', 'Check'],
    ['Kofi', 'Esi', 50000, 'PENDING', 'Kofi says it’s paid', undefined],
    ['Kofi', 'Esi', 20000, 'PENDING', 'Kofi says 200 of it is paid', undefined],

    [
      'you',
      'Kofi',
      50000,
      'PENDING',
      'You’ve paid. Kofi hasn’t confirmed it yet',
      undefined,
    ],
    [
      'you',
      'Kofi',
      20000,
      'PENDING',
      'You’ve paid 200 of it. Kofi hasn’t confirmed it yet',
      undefined,
    ],
    [
      'you',
      'Kofi',
      60000,
      'PENDING',
      'You’ve paid 600. Kofi hasn’t confirmed it yet',
      undefined,
    ],

    [
      'Kofi',
      'you',
      5000,
      'DISPUTED',
      'Their payment of 50 didn’t arrive',
      undefined,
    ],
    [
      'Kofi',
      'you',
      50000,
      'DISPUTED',
      'Their payment didn’t arrive',
      undefined,
    ],
    [
      'you',
      'Kofi',
      5000,
      'DISPUTED',
      'Kofi says your payment of 50 didn’t arrive',
      'Fix',
    ],
    [
      'you',
      'Kofi',
      50000,
      'DISPUTED',
      'Kofi says your payment didn’t arrive',
      'Fix',
    ],
    [
      'Kofi',
      'Esi',
      5000,
      'DISPUTED',
      'Esi says Kofi’s payment of 50 didn’t arrive',
      undefined,
    ],
  ] as const)(
    '%s to %s, with %s %s: %s',
    (from, to, paid, status, label, action) => {
      const state = between(from, to, paid, status)
      expect(state.label).toBe(label)
      expect(state.action).toBe(action)
    },
  )
})
