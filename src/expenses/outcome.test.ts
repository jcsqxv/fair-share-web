import { expect, it } from 'vitest'

import { ama, esi, kofi, yaw } from '@/test/data'
import { newDraft, peopleFor, workOut, type Draft } from './draft'
import { describeOutcome } from './outcome'

const people = peopleFor([ama, kofi, esi], ama.userId)
const outcome = (changes: Partial<Draft>) => {
  const typed: Draft = {
    ...newDraft(people, ama.userId, 'GHS', '2026-12-26'),
    amount: '300',
    ...changes,
  }
  return describeOutcome(typed, people, workOut(typed, people))
}

it.each<[string, Partial<Draft>, object]>([
  [
    'being owed',
    {},
    {
      label: 'You’ll be owed',
      amount: 20000,
      note: 'Kofi owes 100.00, Esi owes 100.00.',
      told: 'Kofi and Esi will be told.',
      owes: false,
    },
  ],
  [
    'owing',
    { payer: kofi.userId },
    {
      label: 'You’ll owe',
      amount: 10000,
      note: 'Kofi is owed 200.00, Esi owes 100.00.',
      told: 'Kofi and Esi will be told.',
      owes: true,
    },
  ],
  [
    'not being part of it',
    { payer: kofi.userId, included: [esi.userId] },
    {
      label: 'Nothing changes for you',
      amount: 0,
      note: 'Kofi is owed 300.00, Esi owes 300.00.',
      told: 'Kofi and Esi will be told.',
      owes: false,
    },
  ],
  [
    'paying their own',
    { paidBy: 'own' },
    {
      label: 'Nobody owes anybody',
      amount: 0,
      note: 'Everyone has paid for themselves, so balances don’t move. It’s saved as a record.',
      told: 'Kofi and Esi will be told.',
      owes: false,
    },
  ],
  [
    'something missing',
    { split: 'exact' },
    {
      label: 'It doesn’t add up yet',
      amount: 30000,
      note: 'GHS\u00A0300.00 of the split is still missing.',
      told: '',
      owes: false,
    },
  ],
])('says what saving does: %s', (_, changes, expected) => {
  expect(outcome(changes)).toEqual(expected)
})

it('keeps a long list of people short', () => {
  const many = peopleFor(
    [
      ama,
      ...Array.from({ length: 8 }, (__, n) => ({
        ...yaw,
        userId: `p${n}`,
        displayName: `P${n} Last`,
      })),
    ],
    ama.userId,
  )
  const typed = {
    ...newDraft(many, ama.userId, 'GHS', '2026-12-26'),
    amount: '9',
  }
  const { note, told } = describeOutcome(typed, many, workOut(typed, many))
  expect(note).toBe('P0 owes 1.00, P1 owes 1.00, P2 owes 1.00, and 5 more.')
  expect(told).toBe('8 people will be told.')
})
