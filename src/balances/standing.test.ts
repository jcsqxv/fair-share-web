import { describe, expect, it } from 'vitest'

import { ama, debt, esi, kofi, settlement, yaw } from '@/test/data'
import { claimsOn, personalBalances } from './standing'

describe('what each person owes', () => {
  it('counts what others owe as positive, largest first', () => {
    expect(
      personalBalances(
        [debt(kofi, ama, 5000), debt(ama, yaw, 7000), debt(esi, ama, 9000)],
        ama.userId,
      ),
    ).toEqual([
      { userId: esi.userId, name: 'Esi Boateng', amount: 9000 },
      { userId: yaw.userId, name: 'Yaw Darko', amount: -7000 },
      { userId: kofi.userId, name: 'Kofi Mensah', amount: 5000 },
    ])
  })

  it('leaves out what others owe each other', () => {
    expect(personalBalances([debt(kofi, esi, 5000)], ama.userId)).toEqual([])
  })
})

describe('payments waiting for an answer', () => {
  const second = { ...settlement, id: 'second', amount: 1500 }
  const sent = {
    ...settlement,
    id: 'sent',
    payer: settlement.recipient,
    recipient: settlement.payer,
  }

  it('are only those made to the person', () => {
    expect(claimsOn([settlement, sent], ama.userId)).toEqual([settlement])
  })

  it('keep more than one from the same person', () => {
    expect(claimsOn([settlement, second], ama.userId)).toHaveLength(2)
  })
})
