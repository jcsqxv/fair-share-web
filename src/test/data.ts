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
  linkedProviders: ['keycloak'],
  phoneNumber: null,
  phoneNumberShownIn: [],
  createdAt: '2026-01-01T09:00:00Z',
  // All of it, so that only the tests about these see them.
  seen: [
    'hint-approve-people',
    'hint-photos',
    'hint-recurring',
    'hint-sidebar',
    'hint-worked-out',
    'tour',
  ],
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

export const [ama, kofi, esi] = group.activeMembers as [
  Schemas['GroupMemberDTO'],
  Schemas['GroupMemberDTO'],
  Schemas['GroupMemberDTO'],
]

/** Yaw left the group after paying for something. */
export const yaw: Schemas['GroupMemberDTO'] = {
  ...member('66666666-6666-4666-8666-666666666666', 'Yaw Darko', 'MEMBER'),
  status: 'LEFT',
}

/** Where Kofi gets paid, as `account` sees it while owing. */
export const kofisMomo: Schemas['PaymentDetailDTO'] = {
  id: '99999999-9999-4999-8999-000000000001',
  kind: 'MOBILE_MONEY',
  service: 'MTN MoMo',
  number: '020 555 0178',
  accountName: 'Kofi Mensah',
  changedAt: '2026-11-01T09:00:00Z',
  changedRecently: false,
}

/** Where `account` gets paid. */
export const ownDetails: Schemas['PaymentDetailDTO'][] = [
  {
    ...kofisMomo,
    id: '99999999-9999-4999-8999-000000000002',
    number: '024 555 0134',
    accountName: 'Ama Owusu',
  },
  {
    ...kofisMomo,
    id: '99999999-9999-4999-8999-000000000003',
    kind: 'BANK_ACCOUNT',
    service: 'Ecobank',
    number: '1441 0001 2345 67',
    accountName: 'Ama Owusu',
  },
]

type Person = Schemas['GroupMemberDTO']

/** One person owing another, the way the API lists it. */
export const debt = (
  from: Person,
  to: Person,
  amount: number,
): Schemas['RawBalanceDTO'] => ({
  fromUserId: from.userId,
  fromDisplayName: from.displayName,
  toUserId: to.userId,
  toDisplayName: to.displayName,
  amount,
})

/** A payment of the plan that settles everyone. */
export const pays = (
  payer: Person,
  recipient: Person,
  amount: number,
): Schemas['SimplifiedPaymentDTO'] => ({
  payerUserId: payer.userId,
  payerDisplayName: payer.displayName,
  recipientUserId: recipient.userId,
  recipientDisplayName: recipient.displayName,
  amount,
})

/**
 * Balances as `account` gets them, with the totals worked out. The plan is to
 * pay each debt as it is, unless another one is given.
 */
export function balancesOf(
  raw: Schemas['RawBalanceDTO'][],
  simplified: Schemas['SimplifiedPaymentDTO'][] = raw.map((one) => ({
    payerUserId: one.fromUserId,
    payerDisplayName: one.fromDisplayName,
    recipientUserId: one.toUserId,
    recipientDisplayName: one.toDisplayName,
    amount: one.amount,
  })),
): Schemas['BalanceSummaryDTO'] {
  const sum = (side: 'fromUserId' | 'toUserId') =>
    raw
      .filter((one) => one[side] === account.id)
      .reduce((total, { amount }) => total + amount, 0)
  const net = sum('toUserId') - sum('fromUserId')
  return {
    groupId: group.id,
    currency: group.currency,
    raw,
    simplified,
    totalOwed: Math.max(net, 0),
    totalOwing: Math.max(-net, 0),
    onHold: [],
  }
}

/**
 * The three people of the API's guide to testing by hand: groceries for 300.00
 * and electricity for 120.00, with the figures the guide gives.
 */
export const flatBalances = balancesOf(
  [debt(kofi, ama, 6000), debt(esi, ama, 8000), debt(esi, kofi, 1000)],
  [pays(kofi, ama, 5000), pays(esi, ama, 9000)],
)

const totalsOf = (
  { userId, displayName, status }: Person,
  figures: Pick<Schemas['MemberTotalsDTO'], 'paid' | 'share'> &
    Partial<Schemas['MemberTotalsDTO']>,
): Schemas['MemberTotalsDTO'] => {
  const { paid, share, sent = 0, received = 0 } = figures
  return {
    userId,
    displayName,
    status,
    sent,
    received,
    balance: paid - share + sent - received,
    paidOnHold: 0,
    shareOnHold: 0,
    ...figures,
  }
}

/** How the balances of `flatBalances` came about, once some was paid back. */
export const flatTotals: Schemas['BalanceTotalsDTO'] = {
  groupId: group.id,
  currency: group.currency,
  members: [
    totalsOf(kofi, { paid: 10000, share: 105400, sent: 90400 }),
    totalsOf(ama, { paid: 276000, share: 97000, received: 165000 }),
    totalsOf(esi, { paid: 21800, share: 105400, sent: 74600 }),
  ],
}

/** A payment as the API sends it to `account`, waiting unless told otherwise. */
export function payment(
  from: Person,
  to: Person,
  changes: Partial<Schemas['SettlementDTO']> = {},
): Schemas['SettlementDTO'] {
  const { status = 'PENDING' } = changes
  const { open = status === 'PENDING' || status === 'DISPUTED' } = changes
  const [isPayer, isRecipient] = [from, to].map(
    ({ userId }) => userId === account.id,
  ) as [boolean, boolean]
  return {
    id: '77777777-7777-4777-8777-777777777777',
    groupId: group.id,
    payer: { id: from.userId, displayName: from.displayName },
    recipient: { id: to.userId, displayName: to.displayName },
    amount: 5000,
    currency: 'GHS',
    settledAt: '2026-12-26',
    note: null,
    proofType: 'TRANSACTION_REFERENCE',
    proofReference: 'MP261226',
    proofImageUrl: null,
    disputeReason: null,
    status,
    open,
    canConfirm: open && isRecipient,
    canDispute: open && isRecipient && status === 'PENDING',
    canSendProof: open && isPayer && status === 'DISPUTED',
    canCancel: open && isPayer,
    canComment: true,
    commentCount: 0,
    history: null,
    createdAt: '2026-12-26T09:00:00Z',
    resolvedAt: null,
    ...changes,
  }
}

/** A step of a payment's history: proof from `person`, or their reason. */
export const step = (
  person: Person,
  type: Schemas['SettlementHistoryDTO']['type'],
  at: string,
  changes: Partial<Schemas['SettlementHistoryDTO']> = {},
): Schemas['SettlementHistoryDTO'] => ({
  type,
  person: { id: person.userId, displayName: person.displayName },
  at,
  proofType: type === 'PROOF' ? 'TRANSACTION_REFERENCE' : null,
  proofReference: null,
  proofImageUrl: null,
  note: null,
  settledAt: type === 'PROOF' ? at.slice(0, 10) : null,
  disputeReason: null,
  ...changes,
})

/** A payment from Kofi to `account`, waiting for an answer. */
export const settlement = payment(kofi, ama)

const paid = (person: Person, amount: number): Schemas['ExpensePayerDTO'] => ({
  userId: person.userId,
  displayName: person.displayName,
  originalAmount: amount,
  groupAmount: amount,
  groupAmountOnHold: 0,
})

/** Something `payers` paid for in equal parts, with a third for `account`. */
export function expense(
  title: string,
  payers: Person[],
  changes: Partial<Schemas['ExpenseSummaryDTO']> = {},
): Schemas['ExpenseSummaryDTO'] {
  const { groupAmount = 30000 } = changes
  return {
    id: title.toLowerCase().replaceAll(' ', '-'),
    groupId: group.id,
    title,
    notes: null,
    category: null,
    expenseDate: '2026-12-26',
    originalAmount: groupAmount,
    originalCurrency: 'GHS',
    groupAmount,
    groupAmountOnHold: 0,
    groupCurrency: 'GHS',
    splitType: 'EQUAL',
    payers: payers.map((person) => paid(person, groupAmount / payers.length)),
    yourShare: groupAmount / 3,
    yourGroupShare: groupAmount / 3,
    yourShareCurrency: 'GHS',
    recurringExpenseId: null,
    commentCount: 0,
    deleted: false,
    createdBy: { id: account.id, displayName: account.displayName },
    createdAt: '2026-12-26T09:00:00Z',
    updatedAt: '2026-12-26T09:00:00Z',
    ...changes,
  }
}

/** A person with an amount, and its value in cedis if that is another. */
type Part = readonly [person: Person, amount: number, inGroup?: number]

/** One expense with all its parts. People come by name, as the API lists them. */
export function expenseDetail(
  title: string,
  {
    amount,
    currency = 'GHS',
    paid: payments,
    shares,
    ...changes
  }: {
    amount: number
    currency?: string
    paid: readonly Part[]
    shares: readonly Part[]
  } & Partial<Schemas['ExpenseDetailDTO']>,
): Schemas['ExpenseDetailDTO'] {
  const byName = (parts: readonly Part[]) =>
    parts.toSorted(([a], [b]) => a.displayName.localeCompare(b.displayName))
  const sum = (parts: readonly Part[]) =>
    parts.reduce((total, [, own, inGroup = own]) => total + inGroup, 0)
  return {
    id: title.toLowerCase().replaceAll(' ', '-'),
    groupId: group.id,
    title,
    notes: null,
    category: null,
    expenseDate: '2026-12-26',
    originalAmount: amount,
    originalCurrency: currency,
    groupAmount: sum(shares),
    groupAmountOnHold: 0,
    groupCurrency: 'GHS',
    exchangeRate: 1,
    rateDate: '2026-12-26',
    splitType: 'EQUAL',
    payers: byName(payments).map(([person, own, inGroup = own]) => ({
      userId: person.userId,
      displayName: person.displayName,
      originalAmount: own,
      groupAmount: inGroup,
      groupAmountOnHold: 0,
    })),
    splits: byName(shares).map(([person, own, inGroup = own]) => ({
      id: `share-of-${person.userId}`,
      userId: person.userId,
      displayName: person.displayName,
      originalAmount: own,
      groupAmount: inGroup,
      groupAmountOnHold: 0,
      targetAmount: own,
      targetCurrency: currency,
      exchangeRate: 1,
    })),
    recurringExpenseId: null,
    photos: [],
    canObject: false,
    canComment: true,
    commentCount: 0,
    objections: [],
    deleted: false,
    createdBy: { id: account.id, displayName: account.displayName },
    createdAt: '2026-12-26T09:00:00Z',
    updatedAt: '2026-12-26T09:00:00Z',
    version: 1,
    ...changes,
  }
}

/** A photo of an expense, with a link that has a signature of its own. */
export function photoBy(
  { userId, displayName }: Person,
  id: string,
  signature = '1',
): Schemas['ExpensePhotoDTO'] {
  return {
    id,
    url: `https://photos.r2.cloudflarestorage.com/expense-photos/${id}.jpg?signature=${signature}`,
    addedBy: { id: userId, displayName },
    addedAt: '2026-12-26T09:20:00Z',
  }
}

/** Paid for by `account`, and split between the three of them. */
export const groceries = expenseDetail('Groceries', {
  amount: 30000,
  category: 'Food',
  paid: [[ama, 30000]],
  shares: [
    [ama, 10000],
    [esi, 10000],
    [kofi, 10000],
  ],
})

const user = ({ userId, displayName }: Person) => ({ id: userId, displayName })

/** Paid for by Kofi, who also added it, so `account` can object to it. */
export const taxi = expenseDetail('Taxi home', {
  amount: 9000,
  category: 'Transport',
  createdBy: user(kofi),
  canObject: true,
  paid: [[kofi, 9000]],
  shares: [
    [ama, 3000],
    [esi, 3000],
    [kofi, 3000],
  ],
})

/** What `person` said about an expense, not answered yet. */
export const objection = (
  person: Person,
  reason: string,
  changes: Partial<Schemas['ExpenseObjectionDTO']> = {},
): Schemas['ExpenseObjectionDTO'] => ({
  id: `objection-of-${person.userId}`,
  person: user(person),
  reason,
  createdAt: '2026-12-26T10:00:00Z',
  status: 'OPEN',
  answer: null,
  answeredBy: null,
  answeredAt: null,
  insistedAt: null,
  endedAt: null,
  canAnswer: false,
  canAccept: person === ama,
  canInsist: false,
  ...changes,
})

/**
 * An expense that one person paid, with objections, and what the API puts on
 * hold for them: their shares, or all of it when the payer is one of them.
 */
export function withObjections(
  expense: Schemas['ExpenseDetailDTO'],
  ...objections: Schemas['ExpenseObjectionDTO'][]
): Schemas['ExpenseDetailDTO'] {
  const open = objections
    .filter(({ endedAt }) => !endedAt)
    .map(({ person }) => person.id)
  const isAll = expense.payers.some(({ userId }) => open.includes(userId))
  const splits = expense.splits.map((split) => ({
    ...split,
    groupAmountOnHold:
      isAll || open.includes(split.userId) ? split.groupAmount : 0,
  }))
  const onHold = splits.reduce((sum, one) => sum + one.groupAmountOnHold, 0)
  return {
    ...expense,
    canObject: expense.canObject && !open.includes(account.id),
    objections,
    splits,
    payers: expense.payers.map((payer) => ({
      ...payer,
      groupAmountOnHold: onHold,
    })),
    groupAmountOnHold: onHold,
  }
}

/** What `person` said, as `account` gets it, who can delete it as an admin. */
export const comment = (
  person: Person,
  text: string,
  changes: Partial<Schemas['CommentDTO']> = {},
): Schemas['CommentDTO'] => ({
  id: text.toLowerCase().replaceAll(/\W+/g, '-'),
  author: user(person),
  createdAt: '2026-12-26T09:12:00Z',
  text,
  deletion: null,
  canDelete: true,
  ...changes,
})

/** What is left of one that was deleted. */
export const deletedComment = (
  person: Person,
  deletion: 'BY_AUTHOR' | 'BY_ADMIN',
): Schemas['CommentDTO'] =>
  comment(person, `${deletion} ${person.userId}`, {
    text: null,
    deletion,
    canDelete: false,
  })

/** The rent, which `account` pays on the 1st and everyone shares. */
export const recurring: Schemas['RecurringExpenseDTO'] = {
  id: '88888888-8888-4888-8888-888888888888',
  groupId: group.id,
  title: 'Rent',
  amount: 240000,
  currency: 'GHS',
  payers: [{ user: user(ama), amount: null }],
  eachPaidOwnShare: false,
  splitType: 'EQUAL',
  splits: [ama, kofi, esi].map((one) => ({ user: user(one), amount: null })),
  category: 'Home',
  notes: null,
  frequency: 'MONTHLY',
  dayOfMonth: 1,
  startDate: '2026-02-01',
  endDate: null,
  nextDueDate: '2027-01-01',
  status: 'ACTIVE',
  pausedReason: null,
  pausedMembers: [],
  createdBy: user(ama),
  createdAt: '2026-01-15T09:00:00Z',
  updatedAt: '2026-01-15T09:00:00Z',
  version: 1,
}

/** With none, two and three decimals, and two the browser gets wrong. */
export const currencies: Schemas['Currency'][] = [
  { code: 'EUR', decimals: 2, name: 'Euro', endDate: '2026-12-25' },
  { code: 'GHS', decimals: 2, name: 'Ghanaian Cedi', endDate: '2026-12-25' },
  { code: 'HUF', decimals: 2, name: 'Hungarian Forint', endDate: '2026-12-25' },
  { code: 'IQD', decimals: 3, name: 'Iraqi Dinar', endDate: '2026-12-25' },
  { code: 'JPY', decimals: 0, name: 'Japanese Yen', endDate: '2026-12-25' },
  { code: 'KWD', decimals: 3, name: 'Kuwaiti Dinar', endDate: '2026-12-25' },
  { code: 'USD', decimals: 2, name: 'US Dollar', endDate: '2026-12-25' },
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
  createdBy: { id: account.id, displayName: account.displayName },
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

/** What waits for the person, newest first as the API sends it. */
export const toDo: Schemas['ToDoDTO'][] = [
  {
    type: 'SETTLEMENT_TO_CONFIRM',
    resourceId: 'to-check',
    groupId: group.id,
    groupName: group.name,
    person: user(kofi),
    amount: 5000,
    currency: 'GHS',
    happenedAt: '2026-12-24T09:00:00Z',
  },
  {
    type: 'JOIN_REQUEST',
    resourceId: 'to-answer',
    groupId: group.id,
    groupName: group.name,
    person: { id: 'jude', displayName: 'Jude' },
    amount: null,
    currency: null,
    happenedAt: '2026-12-23T09:00:00Z',
  },
  {
    type: 'SETTLEMENT_DISPUTED',
    resourceId: 'to-fix',
    groupId: 'lisbon',
    groupName: 'Lisbon trip',
    person: user(kofi),
    amount: 6240,
    currency: 'EUR',
    happenedAt: '2026-12-22T09:00:00Z',
  },
]

export const invite: Schemas['InvitePreviewDTO'] = {
  groupName: 'Sunday football',
  memberCount: 14,
  approvalRequired: true,
  groupFull: false,
  groupId: null,
}

/** Jude, who wants to join Flat 4B. */
export const wantsToJoin: Schemas['JoinRequestDTO'] = {
  ...joinRequest,
  id: 'jude-request',
  groupId: group.id,
  groupName: group.name,
  user: { id: 'jude', displayName: 'Jude Addo' },
}

export const inviteLink: Schemas['GroupInviteEntryDTO'] = {
  duration: 'SEVEN_DAYS',
  url: 'http://localhost:3000/join/aB3_x-9',
  active: true,
  effectivelyActive: true,
  useCount: 2,
  createdAt: '2026-12-26T09:15:00Z',
  createdBy: user(ama),
  expiresAt: '2099-01-02T09:15:00Z',
}

/** Unread, about Flat 4B, and sent by the API's own rules for `type`. */
export const notification = (
  type: Schemas['NotificationDTO']['type'],
  title: string,
  changes: Partial<Schemas['NotificationDTO']> = {},
): Schemas['NotificationDTO'] => ({
  id: title.toLowerCase().replaceAll(' ', '-'),
  type,
  title,
  body: null,
  groupId: group.id,
  resourceType: 'GROUP',
  resourceId: group.id,
  read: false,
  createdAt: '2026-12-01T09:00:00Z',
  readAt: null,
  ...changes,
})

/** Something `actor` did in the group. */
export const activity = (
  action: Schemas['AuditLogDTO']['action'],
  actor: Person,
  changes: Partial<Schemas['AuditLogDTO']> = {},
): Schemas['AuditLogDTO'] => {
  const type = /^(EXPENSE|RECURRING_EXPENSE|SETTLEMENT|MEMBER|INVITE)/.exec(
    action,
  )?.[0]
  return {
    id: `${action} ${actor.userId}`,
    timestamp: '2026-12-01T09:00:00Z',
    action,
    resourceType: (type ?? 'GROUP') as Schemas['AuditLogDTO']['resourceType'],
    resourceId: group.id,
    actor: user(actor),
    before: null,
    after: null,
    ...changes,
  }
}
