import { expect, it } from 'vitest'

import { ama, esi, expense, kofi, yaw } from '@/test/data'
import { whoPaid } from './whoPaid'

it.each([
  [[ama], 'You paid'],
  [[kofi], 'Kofi Mensah paid'],
  [[kofi, esi], 'Kofi Mensah and Esi Boateng paid'],
  [[kofi, ama], 'You and Kofi Mensah paid'],
  [[kofi, esi, yaw], 'Kofi Mensah and 2 others paid'],
  [[kofi, esi, ama], 'You and 2 others paid'],
])('says who paid, with the person first (%#)', (payers, text) => {
  const full = (_: string, name: string) => name
  expect(whoPaid(expense('Rent', payers).payers, ama.userId, full)).toBe(text)
})

it('calls the others what it is told to', () => {
  const payers = expense('Rent', [kofi, ama]).payers
  expect(whoPaid(payers, ama.userId, () => 'Kofi')).toBe('You and Kofi paid')
})
