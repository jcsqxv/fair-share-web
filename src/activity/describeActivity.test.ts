import { beforeEach, expect, it } from 'vitest'

import schema from '../../openapi/openapi.json'
import { activity, ama, currencies, esi, kofi } from '@/test/data'
import { rememberDecimals } from '@/money/decimals'
import { describeActivity } from './describeActivity'

beforeEach(() => rememberDecimals(currencies))

const names = new Map([
  [ama.userId, 'you'],
  [kofi.userId, 'Kofi'],
  [esi.userId, 'Esi'],
])
type Entry = Parameters<typeof describeActivity>[0]
const say = (
  action: string,
  { by = kofi, ...changes }: Partial<Entry> & { by?: typeof kofi } = {},
) => {
  const { title, details } = describeActivity(
    {
      ...activity(action as Entry['action'], by),
      ...changes,
    },
    {
      you: ama.userId,
      currency: 'GHS',
      nameOf: (id, fullName) => names.get(id) ?? fullName,
    },
  )
  return [title, ...details].join(' | ').replace(/\s+/g, ' ')
}

const { userId } = esi
it.each<[string, string, Parameters<typeof say>[1]]>([
  [
    'EXPENSE_CREATED',
    'You added Rent | GHS 50.00',
    { by: ama, after: { title: 'Rent', amount: 5000 } },
  ],
  [
    'EXPENSE_CREATED',
    'Rent was added | GHS 50.00 | It repeats',
    { after: { title: 'Rent', amount: 5000, recurringExpenseId: 'x' } },
  ],
  [
    'EXPENSE_DELETED',
    'Kofi deleted Rent | GHS 50.00',
    { before: { title: 'Rent', amount: 5000 }, after: { deletedAt: 'x' } },
  ],
  [
    'EXPENSE_RESTORED',
    'Kofi put Rent back | GHS 50.00',
    { after: { title: 'Rent', amount: 5000 } },
  ],
  [
    'EXPENSE_OBJECTED',
    'Kofi said Rent isn’t right | “I was away.” | GHS 50.00 is on hold',
    { after: { title: 'Rent', reason: 'I was away.', onHold: 5000 } },
  ],
  [
    'EXPENSE_OBJECTION_ANSWERED',
    'You answered Esi about Rent | “It’s for June.”',
    {
      by: ama,
      after: { title: 'Rent', personId: userId, answer: 'It’s for June.' },
    },
  ],
  [
    'EXPENSE_OBJECTION_INSISTED',
    'Kofi said Rent still isn’t right',
    { after: { title: 'Rent' } },
  ],
  [
    'EXPENSE_OBJECTION_ACCEPTED',
    'Kofi said Rent is right after all',
    { after: { title: 'Rent' } },
  ],
  [
    'EXPENSE_OBJECTION_ENDED',
    'Your objection to Rent ended | Kofi changed the expense',
    { after: { title: 'Rent', personId: ama.userId } },
  ],
  [
    'EXPENSE_OBJECTION_ENDED',
    'Someone’s objection to an expense ended | Kofi changed the expense',
    {},
  ],
  [
    'EXPENSE_UPDATED',
    'Kofi added a photo to an expense',
    { after: { photoId: 'x', photoKey: 'secret' } },
  ],
  [
    'EXPENSE_UPDATED',
    'Kofi removed a photo from an expense',
    { before: { photoId: 'x', photoKey: 'secret' } },
  ],
  [
    'RECURRING_EXPENSE_CREATED',
    'Kofi set up Rent to repeat | EUR 50.00',
    { after: { title: 'Rent', amount: 5000, currency: 'EUR' } },
  ],
  [
    'RECURRING_EXPENSE_UPDATED',
    'Kofi changed Rent, which repeats | EUR 60.00, was EUR 50.00 | New dates',
    {
      before: { title: 'Rent', amount: 5000, currency: 'EUR', dayOfMonth: 1 },
      after: { title: 'Rent', amount: 6000, currency: 'EUR', dayOfMonth: 2 },
    },
  ],
  [
    'RECURRING_EXPENSE_PAUSED',
    'Kofi paused Rent',
    { after: { title: 'Rent', status: 'PAUSED' } },
  ],
  [
    'RECURRING_EXPENSE_PAUSED',
    'A recurring expense was paused | Esi left the group',
    {
      after: { source: 'RECURRING_EXPENSE_JOB', pausedMemberIds: [userId] },
    },
  ],
  [
    'RECURRING_EXPENSE_PAUSED',
    'A recurring expense was paused | No exchange rate.',
    {
      after: {
        source: 'RECURRING_EXPENSE_JOB',
        pausedReason: 'No exchange rate.',
      },
    },
  ],
  [
    'RECURRING_EXPENSE_RESUMED',
    'Kofi started Rent again',
    { after: { title: 'Rent' } },
  ],
  [
    'RECURRING_EXPENSE_ENDED',
    'Kofi stopped Rent',
    { after: { title: 'Rent' } },
  ],
  [
    'RECURRING_EXPENSE_ENDED',
    'A recurring expense came to its end',
    { after: { source: 'RECURRING_EXPENSE_JOB', status: 'ENDED' } },
  ],
  [
    'SETTLEMENT_INITIATED',
    'Kofi said they paid you GHS 50.00',
    { after: { recipientId: ama.userId, amount: 5000 } },
  ],
  ['SETTLEMENT_PROOF_SENT', 'Kofi sent new proof of a payment', {}],
  ['SETTLEMENT_CONFIRMED', 'You confirmed a payment', { by: ama }],
  [
    'SETTLEMENT_DISPUTED',
    'Kofi said a payment didn’t arrive | Not on my statement',
    { after: { disputeReason: 'Not on my statement' } },
  ],
  ['SETTLEMENT_CANCELLED', 'Kofi cancelled a payment', {}],
  ['MEMBER_JOINED', 'Kofi joined', { after: { userId: kofi.userId } }],
  ['MEMBER_JOINED', 'Esi joined | Kofi let them in', { after: { userId } }],
  ['MEMBER_LEFT', 'Kofi left', {}],
  [
    'MEMBER_LEFT',
    'Kofi left | They deleted their account',
    { after: { reason: 'ACCOUNT_DELETED' } },
  ],
  ['MEMBER_REMOVED', 'Kofi removed Esi', { resourceId: userId }],
  [
    'MEMBER_ROLE_CHANGED',
    'Kofi made you an admin',
    { resourceId: ama.userId, after: { role: 'ADMIN' } },
  ],
  [
    'MEMBER_ROLE_CHANGED',
    'Esi is no longer an admin | Kofi changed that',
    { resourceId: userId, after: { role: 'MEMBER' } },
  ],
  [
    'MEMBER_ROLE_CHANGED',
    'You are no longer an admin | You changed that',
    { by: ama, resourceId: ama.userId, after: { role: 'MEMBER' } },
  ],
  ['GROUP_CREATED', 'Kofi created the group', {}],
  [
    'GROUP_UPDATED',
    'Kofi changed the group | Now called Flat 5, was Flat 4B | New description | People need approval to join',
    {
      before: {
        name: 'Flat 4B',
        description: null,
        joinApprovalRequired: false,
      },
      after: { name: 'Flat 5', description: 'Hi', joinApprovalRequired: true },
    },
  ],
  ['GROUP_ARCHIVED', 'Kofi archived the group', {}],
  ['GROUP_REACTIVATED', 'Kofi opened the group again', {}],
  [
    'INVITE_CREATED',
    'Kofi made an invite link | It works for 7 days',
    { after: { duration: 'SEVEN_DAYS' } },
  ],
  ['INVITE_DEACTIVATED', 'Kofi turned off an invite link', {}],
  ['INVITE_DELETED', 'Kofi deleted an invite link', {}],
  ['JOIN_REQUESTED', 'Kofi asked to join', {}],
  ['JOIN_REQUEST_APPROVED', 'Kofi let Esi in', { after: { userId } }],
  // The API gives only the id of someone who never was in the group.
  [
    'JOIN_REQUEST_REJECTED',
    'Kofi declined someone’s request to join',
    { after: { userId: 'unknown' } },
  ],
  ['JOIN_REQUEST_CANCELLED', 'You withdrew your request to join', { by: ama }],
  ['ACCOUNT_DELETED', 'Kofi deleted their account', {}],
  ['SOMETHING_NEW', 'Kofi: something new', {}],
])('describes %s as "%s"', (action, sentence, changes) => {
  expect(say(action, changes)).toBe(sentence)
})

it('has a sentence for every action of the API', () => {
  for (const action of schema.components.schemas.AuditLogDTO.properties.action
    .enum) {
    expect(say(action)).not.toMatch(/undefined|null|NaN|^Kofi:/)
  }
})

it('says what changed in an expense', () => {
  const before = {
    title: 'Rent',
    originalAmount: 5000,
    originalCurrency: 'GHS',
    groupAmount: 5000,
    expenseDate: '2025-12-01',
    splitType: 'EQUAL',
    payers: [{ userId: kofi.userId, groupAmount: 5000 }],
    splits: [{ userId, groupAmount: 5000 }],
  }
  const change = (changes: object) =>
    say('EXPENSE_UPDATED', { before, after: { ...before, ...changes } })
  expect(change({ title: 'Home' })).toBe(
    'Kofi changed Home | It was called Rent',
  )
  // Each part follows the amount, so only the amount is worth saying.
  expect(
    change({
      originalAmount: 6000,
      groupAmount: 6000,
      payers: [{ userId: kofi.userId, groupAmount: 6000 }],
      splits: [{ userId, groupAmount: 6000 }],
    }),
  ).toBe('Kofi changed Rent | GHS 60.00, was GHS 50.00')
  expect(
    change({
      expenseDate: '2025-12-02',
      splitType: 'EXACT',
      payers: [{ userId, groupAmount: 5000 }],
    }),
  ).toBe(
    'Kofi changed Rent | Dated 2 December 2025, was 1 December 2025 | New payers | New split',
  )
  expect(change({})).toBe('Kofi changed Rent')
})
