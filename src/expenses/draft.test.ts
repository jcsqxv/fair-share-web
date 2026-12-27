import { describe, expect, it } from 'vitest'

import { ama, esi, expenseDetail, kofi, yaw } from '@/test/data'
import {
  draftOf,
  newDraft,
  peopleFor,
  toRequest,
  workOut,
  type Draft,
} from './draft'

const people = peopleFor([ama, kofi, esi], ama.userId)
const [a, k, e] = [ama.userId, kofi.userId, esi.userId]

const draft = (changes: Partial<Draft> = {}): Draft => ({
  ...newDraft(people, ama.userId, 'GHS', '2026-12-26'),
  title: 'Groceries',
  amount: '300.00',
  ...changes,
})

const result = (changes: Partial<Draft>) => {
  const { paid, shares, problem } = workOut(draft(changes), people)
  return {
    paid: people.map(({ userId }) => paid.get(userId) ?? 0),
    shares: people.map(({ userId }) => shares.get(userId) ?? 0),
    problem,
  }
}

describe('who paid, and whose it is', () => {
  it('starts with the person paying and everyone sharing', () => {
    expect(result({})).toEqual({
      paid: [30000, 0, 0],
      shares: [10000, 10000, 10000],
      problem: undefined,
    })
  })

  it('takes several payments and exact shares', () => {
    expect(
      result({
        amount: '120',
        paidBy: 'several',
        payments: { [k]: '80', [e]: '40.00' },
        split: 'exact',
        shares: { [a]: '60', [k]: '40', [e]: '20' },
      }),
    ).toEqual({
      paid: [0, 8000, 4000],
      shares: [6000, 4000, 2000],
      problem: undefined,
    })
  })

  it.each(['equal', 'exact'] as const)(
    'has everyone pay their own %s share',
    (split) => {
      const { paid, shares } = result({
        paidBy: 'own',
        split,
        shares: { [a]: '100', [e]: '200' },
      })
      expect(paid).toEqual(shares)
    },
  )

  it('gives what does not divide to the first people', () => {
    expect(result({ amount: '100' }).shares).toEqual([3334, 3333, 3333])
  })

  it('splits only between the people chosen', () => {
    expect(result({ included: [e, k] }).shares).toEqual([0, 15000, 15000])
  })

  it.each([
    ['JPY', '100', [34, 33, 33]],
    ['KWD', '1', [334, 333, 333]],
  ])('counts in the smallest unit of %s', (currency, amount, shares) => {
    expect(result({ currency, amount }).shares).toEqual(shares)
  })
})

describe('what does not add up', () => {
  it.each<[string, Partial<Draft>, object]>([
    ['no amount', { amount: '' }, { text: 'Enter an amount first.', gap: 0 }],
    [
      'an amount that is no number',
      { amount: 'ten' },
      { text: 'Enter an amount first.', gap: 0 },
    ],
    [
      'payments short',
      { paidBy: 'several', payments: { [k]: '80' } },
      {
        part: 'payments',
        text: 'GHS 220.00 of the payments is still missing.',
        short: 'GHS 220.00 left to assign',
        gap: 22000,
      },
    ],
    [
      'shares over',
      { split: 'exact', shares: { [a]: '200', [k]: '100.50' } },
      {
        part: 'shares',
        text: 'GHS 0.50 too much in the split.',
        short: 'GHS 0.50 too much',
        gap: -50,
      },
    ],
    [
      'nobody to split with',
      { included: [] },
      {
        part: 'shares',
        text: 'Pick at least one person to split it with.',
        short: 'Pick at least one person to split it with.',
        gap: 30000,
      },
    ],
    [
      'too little for everyone',
      { amount: '0.02' },
      {
        part: 'shares',
        text: 'GHS 0.02 is too little to split between 3 people.',
        short: 'GHS 0.02 is too little to split between 3 people.',
        gap: 2,
      },
    ],
    [
      'a share that is no number',
      { split: 'exact', shares: { [a]: '200', [k]: '1x' } },
      {
        part: 'shares',
        text: 'Kofi Mensah: Enter a number, such as 12.00.',
        short: 'Kofi Mensah: Enter a number, such as 12.00.',
        gap: 10000,
        userId: k,
      },
    ],
  ])('explains %s', (_, changes, problem) => {
    const found = result(changes).problem
    expect({
      ...found,
      text: found?.text.replaceAll('\u00A0', ' '),
      ...(found?.short && { short: found.short.replaceAll('\u00A0', ' ') }),
    }).toEqual(problem)
  })

  it('reads a zero as nothing', () => {
    expect(
      result({ split: 'exact', shares: { [a]: '300', [k]: '0', [e]: '0.00' } })
        .problem,
    ).toBeUndefined()
  })
})

describe('what is sent', () => {
  const body = (changes: Partial<Draft>) => {
    const typed = draft(changes)
    return toRequest(typed, people, workOut(typed, people))
  }

  it('has one payer without an amount, and an equal split without any', () => {
    expect(body({ title: ' Groceries ', category: ' ', notes: '' })).toEqual({
      title: 'Groceries',
      amount: 30000,
      currency: 'GHS',
      expenseDate: '2026-12-26',
      category: null,
      notes: null,
      payers: [{ userId: a }],
      splitType: 'EQUAL',
      splits: [{ userId: a }, { userId: k }, { userId: e }],
    })
  })

  it('has only people with an amount', () => {
    expect(
      body({
        paidBy: 'several',
        payments: { [a]: '', [k]: '300' },
        split: 'exact',
        shares: { [a]: '300', [e]: '0' },
      }),
    ).toMatchObject({
      payers: [{ userId: k, amount: 30000 }],
      splitType: 'EXACT',
      splits: [{ userId: a, amount: 30000 }],
    })
  })

  it('has no payers when each paid their own share', () => {
    const sent = body({ paidBy: 'own' })
    expect(sent).toMatchObject({ eachPaidOwnShare: true })
    expect(sent).not.toHaveProperty('payers')
  })
})

describe('editing', () => {
  const edit = (saved: ReturnType<typeof expenseDetail>) => {
    const on = [...saved.payers, ...saved.splits]
    const everyone = peopleFor([ama, kofi, esi], a, on)
    const typed = draftOf(saved)
    const sums = workOut(typed, everyone)
    return { typed, everyone, sums, body: toRequest(typed, everyone, sums) }
  }

  it('sends the same money when nothing changed', () => {
    // The API lists people by name, and here Esi had the extra pesewa.
    const saved = expenseDetail('Taxi', {
      amount: 10000,
      paid: [[kofi, 10000]],
      shares: [
        [ama, 3333],
        [esi, 3334],
        [kofi, 3333],
      ],
    })
    const { sums, body } = edit(saved)
    expect(body.splits[0]).toEqual({ userId: e })
    expect(sums.shares.get(e)).toBe(3334)
    expect(body.payers).toEqual([{ userId: k }])
  })

  it('keeps who got the extra unit in a conversion first', () => {
    const saved = expenseDetail('Taxi', {
      amount: 300,
      currency: 'USD',
      paid: [[ama, 300]],
      shares: [
        [ama, 100, 1120],
        [esi, 100, 1121],
        [kofi, 100, 1120],
      ],
    })
    expect(edit(saved).body.splits[0]).toEqual({ userId: e })
  })

  it('keeps who got the extra unit among payers, and among exact shares', () => {
    // At 0.5 to 1, each part here loses half a unit when it's converted.
    const parts = [
      [ama, 5, 2],
      [esi, 3, 2],
      [kofi, 7, 3],
    ] as const
    const saved = expenseDetail('Taxi', {
      amount: 15,
      currency: 'USD',
      splitType: 'EXACT',
      paid: parts,
      shares: [
        [ama, 5, 3],
        [esi, 3, 1],
        [kofi, 7, 3],
      ],
    })
    const { body } = edit({ ...saved, groupAmount: 7 })
    expect(body.payers?.[0]).toEqual({ userId: e, amount: 3 })
    expect(body.splits[0]).toEqual({ userId: a, amount: 5 })
  })

  it.each([
    ['one', [[ama, 300]], 'one'],
    [
      'several',
      [
        [ama, 200],
        [kofi, 100],
      ],
      'several',
    ],
    [
      'own',
      [
        [ama, 100],
        [kofi, 100],
        [esi, 100],
      ],
      'own',
    ],
  ] as const)('works out that %s paid', (_, paid, paidBy) => {
    const saved = expenseDetail('Taxi', {
      amount: 300,
      paid: paid.map(([person, amount]) => [person, amount]),
      shares: [
        [ama, 100],
        [kofi, 100],
        [esi, 100],
      ],
    })
    expect(edit(saved).typed.paidBy).toBe(paidBy)
  })

  it('keeps someone who left, and says so', () => {
    const saved = expenseDetail('Taxi', {
      amount: 200,
      paid: [[yaw, 200]],
      shares: [
        [ama, 100],
        [yaw, 100],
      ],
    })
    const { everyone, body } = edit(saved)
    expect(everyone.at(-1)).toMatchObject({ name: 'Yaw Darko', left: true })
    expect(body.payers).toEqual([{ userId: yaw.userId }])
    expect(body.splits).toEqual([{ userId: a }, { userId: yaw.userId }])
  })
})

it('uses first names, unless two people share one', () => {
  const two = { ...esi, userId: 'other', displayName: 'Kofi Boateng' }
  expect(peopleFor([ama, kofi, esi, two], a).map(({ short }) => short)).toEqual(
    ['You', 'Kofi Mensah', 'Esi', 'Kofi Boateng'],
  )
})
