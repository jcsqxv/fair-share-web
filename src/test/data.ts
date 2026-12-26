import type { components } from '@/api/schema'

type Schemas = components['schemas']

// One story for every test, shaped like the examples in the API's Postman
// collection: Ama, Kofi and Esi share a flat, and `account` is Ama. Change only
// the fields a test is about: `{ ...group, status: 'ARCHIVED' }`.

export const account: Schemas['UserDetailDTO'] = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Ama Owusu',
  email: 'ama@example.com',
  avatarUrl: null,
  defaultCurrency: 'GHS',
  activityEmails: true,
  reminderEmails: true,
  linkedProviders: [],
  createdAt: '2026-01-01T09:00:00Z',
}

const member = (
  userId: string,
  displayName: string,
  role: 'ADMIN' | 'MEMBER',
): Schemas['GroupMemberDTO'] => ({
  userId,
  displayName,
  role,
  status: 'ACTIVE',
  joinedAt: '2026-01-01T09:00:00Z',
})

/** A group that `account` runs. */
export const group: Schemas['GroupDetailDTO'] = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Flat 4B',
  currency: 'GHS',
  status: 'ACTIVE',
  joinApprovalRequired: false,
  activeMembers: [
    member(account.id, account.displayName, 'ADMIN'),
    member('33333333-3333-4333-8333-333333333333', 'Kofi Mensah', 'MEMBER'),
    member('44444444-4444-4444-8444-444444444444', 'Esi Boateng', 'MEMBER'),
  ],
  createdBy: { id: account.id, displayName: account.displayName },
  createdAt: '2026-01-01T09:00:00Z',
  updatedAt: '2026-01-01T09:00:00Z',
}

/** With none, two and three decimals, and two the browser gets wrong. */
export const currencies: Schemas['Currency'][] = [
  { code: 'GHS', name: 'Ghanaian Cedi', endDate: '2026-12-25' },
  { code: 'HUF', name: 'Hungarian Forint', endDate: '2026-12-25' },
  { code: 'IQD', name: 'Iraqi Dinar', endDate: '2026-12-25' },
  { code: 'JPY', name: 'Japanese Yen', endDate: '2026-12-25' },
  { code: 'KWD', name: 'Kuwaiti Dinar', endDate: '2026-12-25' },
  { code: 'USD', name: 'US Dollar', endDate: '2026-12-25' },
]
