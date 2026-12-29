import { describe, expect, it } from 'vitest'

import { ama, debt, esi, kofi, payment, pays, yaw } from '@/test/data'
import { mostToPay, needsAnswer, plannedWith, withPayments } from './standing'

describe('what the plan has for the person', () => {
  it('counts what others owe as positive, largest first', () => {
    expect(
      plannedWith(
        [pays(kofi, ama, 5000), pays(ama, yaw, 7000), pays(esi, ama, 9000)],
        ama.userId,
      ),
    ).toEqual([
      { userId: esi.userId, name: 'Esi Boateng', amount: 9000 },
      { userId: yaw.userId, name: 'Yaw Darko', amount: -7000 },
      { userId: kofi.userId, name: 'Kofi Mensah', amount: 5000 },
    ])
  })

  it('leaves out what others pay each other', () => {
    expect(plannedWith([pays(kofi, esi, 5000)], ama.userId)).toEqual([])
  })
})

describe('the plan with the payments made for it', () => {
  it('never shows a closed dispute with a balance, only the open one', () => {
    const plan = [pays(kofi, ama, 5000)]
    const closed = payment(kofi, ama, { status: 'DISPUTED', open: false })
    const [alone] = withPayments(plan, [closed], ama.userId)
    expect(alone?.payment).toBeUndefined()
    // Even when it's the newer one.
    const open = payment(kofi, ama, { id: 'open', status: 'DISPUTED' })
    const [both] = withPayments(plan, [closed, open], ama.userId)
    expect(both?.payment).toBe(open)
  })

  it('puts the person’s own first, and those with a payment before others', () => {
    const plan = [
      pays(yaw, kofi, 9000),
      pays(esi, yaw, 8000),
      pays(esi, ama, 7000),
      pays(kofi, ama, 5000),
    ]
    const claim = payment(kofi, ama)
    const other = payment(esi, yaw)
    expect(
      withPayments(plan, [claim, other], ama.userId).map(
        ({ payerName, recipientName, payment }) => [
          payerName,
          recipientName,
          payment,
        ],
      ),
    ).toEqual([
      ['Kofi Mensah', 'Ama Owusu', claim],
      ['Esi Boateng', 'Ama Owusu', undefined],
      ['Esi Boateng', 'Yaw Darko', other],
      ['Yaw Darko', 'Kofi Mensah', undefined],
    ])
  })
})

it('lets nobody pay more than they owe or the other is owed', () => {
  const raw = [
    debt(ama, kofi, 5000),
    debt(ama, esi, 3000),
    debt(yaw, kofi, 1000),
  ]
  expect(mostToPay([], raw, ama.userId, kofi.userId)).toBe(6000)
  expect(mostToPay([], raw, ama.userId, esi.userId)).toBe(3000)
  expect(mostToPay([], raw, kofi.userId, ama.userId)).toBe(0)
  // What waits for an answer is taken off, whoever sent it.
  const waiting = payment(yaw, kofi, { amount: 1000 })
  expect(mostToPay([waiting], raw, ama.userId, kofi.userId)).toBe(5000)
})

it.each([
  ['one to check', payment(kofi, ama), true],
  ['one that waits for somebody else', payment(ama, kofi), false],
  ['one to send again', payment(ama, kofi, { status: 'DISPUTED' }), true],
  ['one they disputed', payment(kofi, ama, { status: 'DISPUTED' }), false],
  [
    'a closed one',
    payment(ama, kofi, { status: 'DISPUTED', open: false }),
    false,
  ],
])('knows whether %s needs the person', (_, one, needs) => {
  expect(needsAnswer(one)).toBe(needs)
})
