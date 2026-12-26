import type { components } from '@/api/schema'

type Schemas = components['schemas']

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
