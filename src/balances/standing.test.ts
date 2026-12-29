import { describe, expect, it } from 'vitest'

import { ama, debt, esi, kofi, payment, pays, yaw } from '@/test/data'
import {
  mostToPay,
  needsAnswer,
  ownStanding,
  plannedWith,
  withPayments,
} from './standing'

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

describe('what a group’s first page shows beside the person’s total', () => {
  const disputed = { status: 'DISPUTED' } as const
  const at = (id: string, day: number) => ({
    id,
    createdAt: `2026-12-${day}T09:00:00Z`,
  })
  const toFix = payment(ama, kofi, { ...disputed, ...at('fix', 24) })
  const toCheck = payment(kofi, ama, at('check', 22))
  const waiting = payment(ama, esi, at('waiting', 20))
  const owing = { total: -100, canChange: true }
  const of = (...payments: Parameters<typeof ownStanding>[0] & object) =>
    ownStanding(payments, ama.userId, owing)

  it('puts fixing before checking, and checking before waiting', () => {
    expect(of(waiting, toCheck, toFix).notice).toEqual({
      kind: 'fix',
      payment: toFix,
    })
    expect(of(waiting, toCheck).notice?.kind).toBe('check')
    expect(of(waiting).notice?.kind).toBe('waiting')
  })

  it('takes the oldest of several', () => {
    const older = payment(esi, ama, at('older', 21))
    expect(of(toCheck, older).notice?.payment).toBe(older)
  })

  it('leaves out what the person can do nothing about or wait for', () => {
    expect(
      of(
        // Closed, someone else’s to fix, and between other people.
        payment(ama, kofi, { ...disputed, open: false }),
        payment(kofi, ama, disputed),
        payment(kofi, esi),
      ).notice,
    ).toBeUndefined()
  })

  it('offers to pay only without a payment that shows', () => {
    expect(of().canPay).toBe(true)
    expect(of(waiting).canPay).toBe(false)
    expect(of(toCheck).canPay).toBe(false)
    expect(of(toFix).canPay).toBe(false)
  })

  it('offers it only to someone who owes, where paying is possible', () => {
    const canPay = (
      payments: [] | undefined,
      total: number,
      canChange = true,
    ) => ownStanding(payments, ama.userId, { total, canChange }).canPay
    expect(canPay([], 100)).toBe(false)
    expect(canPay([], 0)).toBe(false)
    expect(canPay([], -100, false)).toBe(false)
    expect(canPay(undefined, -100)).toBe(false)
  })
})
