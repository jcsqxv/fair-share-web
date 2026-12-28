import { expect, it } from 'vitest'

import { guessCurrency } from './guessCurrency'

it('goes by the region of the first language that has one', () => {
  expect(guessCurrency(['en', 'en-GH'], 'Etc/UTC')).toBe('GHS')
})

it('goes by the time zone where there is no region', () => {
  expect(guessCurrency(['en'], 'Africa/Accra')).toBe('GHS')
})

it('takes the time zone when the two disagree', () => {
  expect(guessCurrency(['en-US'], 'Africa/Accra')).toBe('GHS')
})

it('gives nothing for places it does not know', () => {
  expect(guessCurrency(['en', 'es-AR'], 'Etc/UTC')).toBeUndefined()
})
