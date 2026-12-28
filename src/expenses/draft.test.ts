import { describe, expect, it } from 'vitest'

import { ama, esi, expenseDetail, kofi, yaw } from '@/test/data'
import {
  draftOf,
  isChanged,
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
  const sums = workOut(draft(changes), people)
  const list = (amounts: ReadonlyMap<string, number>) =>
    people.map(({ userId }) => amounts.get(userId) ?? 0)
  return { ...sums, paid: list(sums.paid), shares: list(sums.shares) }
}
const plain = (text: string | undefined) => text?.replaceAll('\u00A0', ' ')

describe('who paid, and whose it is', () => {
  it('starts with the person paying and everyone sharing', () => {
    expect(result({})).toMatchObject({
      total: 30000,
      paid: [30000, 0, 0],
      shares: [10000, 10000, 10000],
      problems: {},
    })
  })

  it('takes several payments and exact shares', () => {
    expect(
      result({
        amount: '120',
        paidBy: 'several',
        payments: { [a]: '0', [k]: '80', [e]: '40.00' },
        split: 'exact',
        shares: { [a]: '60', [k]: '40', [e]: '20' },
      }),
    ).toMatchObject({
      paid: [0, 8000, 4000],
      shares: [6000, 4000, 2000],
      problems: {},
    })
  })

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

describe('amounts that fill in', () => {
  it('shares what is left between whoever has nothing typed', () => {
    expect(
      result({ amount: '100.00', split: 'exact', shares: { [a]: '50.00' } }),
    ).toMatchObject({
      shares: [5000, 2500, 2500],
      rest: { shares: [k, e] },
      problems: {},
    })
  })

  it('does the same for payments, in the smallest unit', () => {
    expect(
      result({
        amount: '100',
        paidBy: 'several',
        payments: { [k]: '0.01', [a]: ' ' },
      }),
    ).toMatchObject({ paid: [5000, 1, 4999], problems: {} })
  })

  it('leaves nothing for them once it is all given out', () => {
    expect(
      result({ split: 'exact', shares: { [a]: '100', [k]: '200' } }),
    ).toMatchObject({
      shares: [10000, 20000, 0],
      rest: { shares: [] },
      problems: {},
    })
  })

  it('adds up an empty amount from the split', () => {
    expect(
      result({
        amount: '',
        split: 'exact',
        shares: { [a]: '20', [k]: '35.50' },
      }),
    ).toMatchObject({
      total: 5550,
      addedUpFrom: 'shares',
      paid: [5550, 0, 0],
      problems: {},
    })
  })

  it('adds it up from the payments, which a smaller split then shares', () => {
    expect(
      result({
        amount: '',
        paidBy: 'several',
        payments: { [a]: '20', [k]: '10' },
        split: 'exact',
        shares: { [a]: '5' },
      }),
    ).toMatchObject({
      total: 3000,
      addedUpFrom: 'payments',
      shares: [500, 1250, 1250],
      problems: {},
    })
  })

  it('stops adding up once an amount is typed', () => {
    expect(
      result({
        amount: '50',
        split: 'exact',
        shares: { [a]: '20', [k]: '20', [e]: '0' },
      }),
    ).toMatchObject({ total: 5000, addedUpFrom: undefined })
  })
})

describe('what does not add up', () => {
  const typed = { [a]: '150', [k]: '90', [e]: '40' }

  it.each<[string, Partial<Draft>, object]>([
    ['no amount', { amount: '' }, { amount: 'Enter an amount' }],
    [
      'an amount that is no number',
      { amount: 'ten' },
      { amount: 'Enter a number, such as 12.00' },
    ],
    [
      'an amount that is too large',
      { currency: 'KWD', amount: '1000000000.001' },
      { amount: 'Enter at most KWD 1,000,000,000.000' },
    ],
    [
      'an amount that adds up to too much',
      {
        amount: '',
        split: 'exact',
        shares: { [a]: '10000000000', [k]: '1' },
      },
      { amount: 'Enter at most GHS 10,000,000,000.00' },
    ],
    [
      'payments short',
      { paidBy: 'several', payments: typed },
      { payments: '20.00 left' },
    ],
    [
      'shares over, though someone has nothing typed',
      { split: 'exact', shares: { [a]: '200', [k]: '100.50' } },
      { shares: '0.50 too much' },
    ],
    [
      'both at once',
      { paidBy: 'several', payments: typed, split: 'exact', shares: typed },
      { payments: '20.00 left', shares: '20.00 left' },
    ],
    [
      'nobody to split with',
      { included: [] },
      { shares: 'Choose at least one person' },
    ],
    [
      'too little for everyone',
      { amount: '0.02' },
      { shares: 'GHS 0.02 is too little to split between 3 people' },
    ],
    [
      'a share that is no number',
      { split: 'exact', shares: { [a]: '200', [k]: '1x' } },
      { shares: 'Kofi: Enter a number, such as 12.00' },
    ],
  ])('explains %s', (_, changes, expected) => {
    const { amount, payments, shares } = result(changes).problems
    expect({
      ...(amount && { amount: plain(amount.text) }),
      ...(payments && { payments: plain(payments.text) }),
      ...(shares && { shares: plain(shares.text) }),
    }).toEqual(expected)
  })

  it('says whose amount can’t be read', () => {
    expect(
      result({ split: 'exact', shares: { [k]: '1x' } }).problems.shares?.userId,
    ).toBe(k)
  })

  it('reads a zero as nothing, and an unfinished amount as it is', () => {
    expect(
      result({
        amount: '300.',
        split: 'exact',
        shares: { [a]: '300', [k]: '0', [e]: '0.00' },
      }).problems,
    ).toEqual({})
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

  it('says so when each paid their own share, however it was typed', () => {
    const sent = body({ paidBy: 'several' })
    expect(sent).toMatchObject({ eachPaidOwnShare: true, splitType: 'EQUAL' })
    expect(sent).not.toHaveProperty('payers')
    expect(body({ included: [a] })).toMatchObject({ payers: [{ userId: a }] })
  })
})

describe('editing', () => {
  const edit = (saved: ReturnType<typeof expenseDetail>) => {
    const on = [...saved.payers, ...saved.splits]
    const everyone = peopleFor([ama, kofi, esi], a, on)
    const typed = draftOf(saved, everyone)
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
      'several',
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

  it('gives nobody a new share when only the amount changes', () => {
    const saved = expenseDetail('Taxi', {
      amount: 300,
      splitType: 'EXACT',
      paid: [[ama, 300]],
      shares: [
        [ama, 100],
        [kofi, 200],
      ],
    })
    const { typed, everyone } = edit(saved)
    const sums = workOut({ ...typed, amount: '4' }, everyone)
    expect(sums.problems.shares?.text).toBe('1.00 left')
    expect(sums.shares.get(e)).toBeUndefined()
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

describe('whether anything was changed', () => {
  const changed = (changes: Partial<Draft>, from: Partial<Draft> = {}) =>
    isChanged(draft({ ...from, ...changes }), draft(from))

  it('looks past spaces and the order people were chosen in', () => {
    expect(changed({ title: ' Groceries ', included: [e, a, k] })).toBe(false)
  })

  it('leaves out what is hidden', () => {
    expect(
      changed({ payments: { [k]: '5' }, shares: { [k]: '0' }, endDate: 'x' }),
    ).toBe(false)
    expect(changed({ payer: k }, { paidBy: 'several' })).toBe(false)
  })

  it('takes an emptied amount of a person as blank', () => {
    expect(changed({ shares: { [a]: '' } }, { split: 'exact' })).toBe(false)
  })

  it('sees what was typed or chosen', () => {
    for (const changes of [
      { title: 'Rent' },
      { amount: '3' },
      { payer: k },
      { included: [a] },
      { split: 'exact' },
      { repeats: 'WEEKLY' },
      { category: 'Food' },
      { notes: 'MoMo' },
    ] satisfies Partial<Draft>[]) {
      expect(changed(changes)).toBe(true)
    }
  })
})
