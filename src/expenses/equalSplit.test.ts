import { expect, it } from 'vitest'

import { equalSplit } from './equalSplit'

it.each([
  [10000, 3, [3334, 3333, 3333]],
  [30000, 3, [10000, 10000, 10000]],
  [11, 4, [3, 3, 3, 2]],
  [3, 3, [1, 1, 1]],
  [500, 1, [500]],
])('splits %i between %i', (amount, people, shares) => {
  expect(equalSplit(amount, people)).toEqual(shares)
})

it('adds up for the largest amount', () => {
  const shares = equalSplit(1_000_000_000_000, 7) ?? []
  expect(shares.reduce((sum, share) => sum + share, 0)).toBe(1_000_000_000_000)
})

it.each([
  [2, 3],
  [100, 0],
])('refuses to split %i between %i', (amount, people) => {
  expect(equalSplit(amount, people)).toBeNull()
})
