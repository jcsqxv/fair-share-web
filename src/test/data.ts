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

const summary = (
  changes: Pick<Schemas['GroupSummaryDTO'], 'id' | 'name'> &
    Partial<Schemas['GroupSummaryDTO']>,
): Schemas['GroupSummaryDTO'] => ({
  description: null,
  currency: 'GHS',
  status: 'ACTIVE',
  activeMembers: 3,
  yourBalance: 0,
  createdAt: '2026-01-01T09:00:00Z',
  lastActivityAt: '2026-12-21T09:00:00Z',
  ...changes,
})

/** Being owed, owing, settled up, and archived. The first is `group`. */
export const groups = [
  summary({ id: group.id, name: group.name, yourBalance: 14000 }),
  summary({
    id: 'lisbon',
    name: 'Lisbon trip',
    currency: 'EUR',
    yourBalance: -6240,
  }),
  summary({ id: 'office', name: 'Office lunch', activeMembers: 1 }),
  summary({ id: 'beach', name: 'Beach house 2025', status: 'ARCHIVED' }),
]

/** A list as the API sends it, cut into pages of 20 unless told otherwise. */
export function pageOf<Item>(items: Item[], number = 0, size = 20) {
  return {
    content: items.slice(number * size, (number + 1) * size),
    page: {
      number,
      size,
      totalElements: items.length,
      totalPages: Math.ceil(items.length / size),
    },
  }
}

export const joinRequest: Schemas['JoinRequestDTO'] = {
  id: 'book-club-request',
  groupId: 'book-club',
  groupName: 'Book club',
  user: { id: account.id, displayName: account.displayName },
  status: 'PENDING',
  createdAt: '2026-12-24T09:00:00Z',
  decidedAt: null,
}
