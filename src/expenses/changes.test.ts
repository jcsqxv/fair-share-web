import { expect, it } from 'vitest'

import { ama, esi, expenseDetail, groceries, kofi, yaw } from '@/test/data'
import { changesOf } from './changes'
import { peopleFor } from './draft'

const people = peopleFor([ama, kofi, esi], ama.userId, [yaw])

it.each([
  ['one payer', groceries],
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
  const nets = changesOf(expense, people).map(({ net }) => net)
  expect(nets.reduce((sum, net) => sum + net, 0)).toBe(0)
})
