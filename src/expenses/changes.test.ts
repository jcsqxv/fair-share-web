import { expect, it } from 'vitest'

import {
  ama,
  esi,
  expenseDetail,
  groceries,
  kofi,
  objection,
  withObjections,
  yaw,
} from '@/test/data'
import { changesOf, describeChange } from './changes'
import { peopleFor } from './draft'

const people = peopleFor([ama, kofi, esi], ama.userId, [yaw])

it.each([
  ['one payer', groceries],
  ['a share on hold', withObjections(groceries, objection(kofi, 'No.'))],
  ['all of it on hold', withObjections(groceries, objection(ama, 'No.'))],
  [
    'several payers, one of whom left',
    expenseDetail('Taxi', {
      amount: 10000,
      splitType: 'EXACT',
      paid: [
        [yaw, 3333],
        [kofi, 6667],
      ],
      shares: [
        [ama, 3334],
        [kofi, 3333],
        [esi, 3333],
      ],
    }),
  ],
])('adds up to nothing with %s', (_, expense) => {
  const all = changesOf(expense, people)
  expect(all.reduce((sum, { net }) => sum + net, 0)).toBe(0)
  expect(all.reduce((sum, { netOnHold }) => sum + netOnHold, 0)).toBe(0)
})

it('says what a payer who owes would get back', () => {
  const half = expenseDetail('Dinner', {
    amount: 9000,
    paid: [
      [ama, 1000],
      [esi, 8000],
    ],
    shares: [
      [ama, 4500],
      [kofi, 4500],
    ],
  })
  const [payer, ...payers] = half.payers
  const [change] = changesOf(
    { ...half, payers: [{ ...payer!, groupAmountOnHold: 500 }, ...payers] },
    people,
  )
  expect(describeChange(change!, 'GHS')).toEqual({
    label: 'You owe',
    reason: '5.00 that you’d get back is on hold',
  })
})
