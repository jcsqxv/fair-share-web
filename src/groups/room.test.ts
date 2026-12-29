import { expect, it } from 'vitest'

import { room } from './room'

it.each([
  ['none', 0, 30, { left: 30, isNear: false, isFull: false }],
  ['normal', 24, 30, { left: 6, isNear: false, isFull: false }],
  ['near', 25, 30, { left: 5, isNear: true, isFull: false }],
  ['full', 30, 30, { left: 0, isNear: false, isFull: true }],
  ['above', 32, 30, { left: 0, isNear: false, isFull: true }],
])('works out what is left: %s', (_, count, limit, expected) => {
  expect(room(count, limit)).toEqual({ count, limit, ...expected })
})

it.each([null, undefined])('knows no room without a limit: %s', (limit) => {
  expect(room(12, limit)).toBeUndefined()
})
