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
  expect(whoPaid(expense('Rent', payers).payers, ama.userId)).toBe(text)
})
