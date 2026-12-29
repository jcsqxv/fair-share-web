import { expect, it } from 'vitest'

import { group, notification } from '@/test/data'
import { targetOf, toneOf } from './kinds'

const home = `/groups/${group.id}`

it.each([
  ['EXPENSE_ADDED', 'EXPENSE', `${home}/expenses/1`],
  ['EXPENSE_DELETED', 'EXPENSE', `${home}/expenses/1`],
  ['EXPENSE_OBJECTED', 'EXPENSE', `${home}/expenses/1`],
  ['EXPENSE_OBJECTION_ANSWERED', 'EXPENSE', `${home}/expenses/1`],
  ['EXPENSE_OBJECTION_ENDED', 'EXPENSE', `${home}/expenses/1`],
  ['EXPENSE_OBJECTION_INSISTED', 'EXPENSE', `${home}/expenses/1`],
  ['SETTLEMENT_PROOF_SENT', 'SETTLEMENT', `${home}/settlements/1`],
  ['SETTLEMENT_DISPUTED', 'SETTLEMENT', `${home}/settlements/1`],
  [
    'RECURRING_EXPENSE_PAUSED',
    'RECURRING_EXPENSE',
    `${home}/recurring-expenses/1`,
  ],
  ['COMMENT_ADDED', 'EXPENSE', `${home}/expenses/1#comments`],
  ['COMMENT_ADDED', 'SETTLEMENT', `${home}/settlements/1#comments`],
  ['JOIN_REQUESTED', 'JOIN_REQUEST', `${home}/people`],
  ['MEMBER_JOINED', 'MEMBER', `${home}/people`],
  ['MEMBER_LEFT', 'GROUP', `${home}/people`],
  ['BALANCE_REMINDER', 'GROUP', `${home}/balances`],
  ['GROUP_ARCHIVED', 'GROUP', home],
  ['GROUP_REACTIVATED', 'GROUP', home],
  // Nothing says what it's about.
  ['EXPENSE_ADDED', null, home],
] as const)('leads from %s about %s to %s', (type, resourceType, to) => {
  const one = notification(type, 'Title', { resourceType, resourceId: '1' })
  expect(targetOf(one)?.to).toBe(to)
})

it('leads nowhere without a group', () => {
  expect(
    targetOf(notification('GROUP_ARCHIVED', 'Title', { groupId: null })),
  ).toBeUndefined()
})

it.each([
  ['EXPENSE_OBJECTED', 'waiting'],
  ['EXPENSE_OBJECTION_ANSWERED', 'waiting'],
  ['EXPENSE_OBJECTION_INSISTED', 'waiting'],
  ['EXPENSE_OBJECTION_ENDED', 'other'],
  ['SETTLEMENT_PROOF_SENT', 'waiting'],
  ['COMMENT_ADDED', 'other'],
] as const)('colours %s as %s', (type, tone) => {
  expect(toneOf(notification(type, 'Title'))).toBe(tone)
})
