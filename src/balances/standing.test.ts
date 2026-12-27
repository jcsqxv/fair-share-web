import { describe, expect, it } from 'vitest'

import { ama, esi, kofi, pays, settlement, yaw } from '@/test/data'
import { claimsOn, plannedWith } from './standing'

describe('what the plan has for the person', () => {
  it('counts what others owe as positive, largest first', () => {
    expect(
      plannedWith(
        [pays(kofi, ama, 5000), pays(ama, yaw, 7000), pays(esi, ama, 9000)],
        ama.userId,
      ),
    ).toEqual([
      { userId: esi.userId, name: 'Esi Boateng', amount: 9000 },
      { userId: yaw.userId, name: 'Yaw Darko', amount: -7000 },
      { userId: kofi.userId, name: 'Kofi Mensah', amount: 5000 },
    ])
  })

  it('leaves out what others pay each other', () => {
    expect(plannedWith([pays(kofi, esi, 5000)], ama.userId)).toEqual([])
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
