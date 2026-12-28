import { expect, it } from 'vitest'

import { ama, esi, kofi } from '@/test/data'
import { newDraft, peopleFor, workOut, type Draft } from './draft'
import { describeOutcome } from './outcome'

const people = peopleFor([ama, kofi, esi], ama.userId)
const [a, k, e] = [ama.userId, kofi.userId, esi.userId]

it.each<[string, Partial<Draft>, object]>([
  [
    'being owed',
    {},
    {
      label: 'You’ll be owed',
      amount: 20000,
      note: 'Your share is GHS 100.00.',
      tone: 'you',
    },
  ],
  [
    'owing one person',
    { payer: k },
    { label: 'You’ll owe Kofi', amount: 10000, tone: 'other' },
  ],
  [
    'owing several',
    { paidBy: 'several', payments: { [a]: '0' } },
    { label: 'You’ll owe them', amount: 10000, tone: 'other' },
  ],
  [
    'not being part of it',
    { payer: k, included: [e] },
    {
      label: 'Changes nothing for you',
      amount: 0,
      note: 'You have no share in this.',
      tone: 'settled',
    },
  ],
  [
    'something that doesn’t add up',
    { split: 'exact', shares: { [a]: '150', [k]: '90', [e]: '40' } },
    { label: 'You’ll be owed', amount: 15000, note: 'Split: 20.00 left.' },
  ],
  [
    'nothing typed yet',
    { amount: '' },
    { amount: 0, note: 'Type an amount to see what changes.', tone: 'you' },
  ],
  [
    'an amount that is too large',
    { amount: '10000000000.01' },
    {
      label: 'Too large',
      amount: undefined,
      note: 'Enter a smaller amount to see what changes.',
      tone: 'settled',
    },
  ],
])('says what saving does: %s', (_, changes, expected) => {
  const typed: Draft = {
    ...newDraft(people, a, 'GHS', '2026-12-26'),
    amount: '300',
    ...changes,
  }
  const outcome = describeOutcome(typed, people, workOut(typed, people))
  expect({
    ...outcome,
    note: outcome.note.replaceAll('\u00A0', ' '),
  }).toMatchObject(expected)
})
