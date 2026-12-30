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
      note: 'You paid GHS 300.00 and your share is GHS 100.00, so you’re owed GHS 200.00.',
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
    { label: 'You’ll be owed', amount: 15000, note: 'Shared by: 20.00 left.' },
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

const yaw = { userId: 'yaw', displayName: 'Yaw Boateng' }
const four = peopleFor([ama, kofi, esi, yaw], ama.userId)
const several = (payments: Record<string, string>): Partial<Draft> => ({
  paidBy: 'several',
  payments,
})
const shares = (own: string, kofis: string, esis: string): Partial<Draft> => ({
  split: 'exact',
  shares: { [a]: own, [k]: kofis, [e]: esis, yaw: '0' },
})

it.each<[Partial<Draft>, string]>([
  [
    { payer: k },
    'Kofi paid GHS 300.00. Your share is GHS 100.00, so you owe Kofi GHS 100.00.',
  ],
  [
    {},
    'You paid GHS 300.00 and your share is GHS 100.00, so you’re owed GHS 200.00.',
  ],
  [
    { included: [k, e] },
    'You paid GHS 300.00 and have no share, so you’re owed all of it.',
  ],
  [
    several({ [a]: '200', [k]: '100' }),
    'You paid GHS 200.00 and your share is GHS 100.00, so you’re owed GHS 100.00.',
  ],
  [
    several({ [a]: '50', [k]: '250' }),
    'You paid GHS 50.00 and your share is GHS 100.00, so you owe GHS 50.00.',
  ],
  [
    { ...several({ [a]: '200', [k]: '100' }), included: [k, e] },
    'You paid GHS 200.00 and have no share, so you’re owed GHS 200.00.',
  ],
  [
    several({ [k]: '200', [e]: '100' }),
    'Kofi and Esi paid. Your share is GHS 100.00, so you owe GHS 100.00.',
  ],
  [
    {
      ...several({ [k]: '100', [e]: '100', yaw: '100' }),
      ...shares('100', '100', '100'),
    },
    'Kofi and 2 others paid. Your share is GHS 100.00, so you owe GHS 100.00.',
  ],
  [
    several({ [a]: '100', [k]: '200' }),
    'You paid GHS 100.00, which is your share.',
  ],
  [{ payer: k, included: [e] }, 'You have no share in this.'],
  [
    { repeats: 'MONTHLY' },
    'You pay GHS 300.00 and your share is GHS 100.00, so you’re owed GHS 200.00.',
  ],
  [
    { repeats: 'MONTHLY', payer: k },
    'Kofi pays GHS 300.00. Your share is GHS 100.00, so you owe Kofi GHS 100.00.',
  ],
  [
    { repeats: 'WEEKLY', ...several({ [k]: '200', [e]: '100' }) },
    'Kofi and Esi pay. Your share is GHS 100.00, so you owe GHS 100.00.',
  ],
])('explains the person’s own case: %o', (changes, expected) => {
  const typed: Draft = {
    ...newDraft(four, a, 'GHS', '2026-12-26'),
    amount: '300',
    included: [a, k, e],
    ...changes,
  }
  const { note } = describeOutcome(typed, four, workOut(typed, four))
  expect(note.replaceAll('\u00A0', ' ')).toBe(expected)
})
