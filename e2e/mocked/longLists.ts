import {
  account,
  activity,
  ama,
  balancesOf,
  comment,
  debt,
  deletedComment,
  expense,
  expenseDetail,
  groceries,
  group,
  groups,
  notification,
  kofi,
  kofisMomo,
  objection,
  pageOf,
  payment,
  pays,
  recurring,
  settlement,
  step,
  taxi,
  wantsToJoin,
  withObjections,
} from '../../src/test/data'
import type { FakeApi } from './fixtures'

const times = <Item>(count: number, make: (index: number) => Item) =>
  Array.from({ length: count }, (_, index) => make(index))

const longName = 'The very long name that someone typed without thinking'
const oneWord = 'Donaudampfschifffahrtsgesellschaft'

const people = [
  ama,
  ...times(29, (index) => ({
    ...ama,
    userId: `person-${index}`,
    displayName: `${index % 2 ? longName : oneWord} ${index}`,
    role: 'MEMBER' as const,
  })),
]
const others = people.slice(1)

const longPayment = {
  amount: 1_000_000_000_00,
  disputeReason: `${oneWord} ${longName}`,
}
const other = { ...kofi, displayName: `${oneWord} ${longName}` }
const reason = { disputeReason: `${oneWord} ${longName}` }

/** It didn't arrive, says someone with a long name. */
export const refused = payment(ama, other, {
  ...longPayment,
  id: 'refused',
  status: 'DISPUTED',
  history: [
    step(ama, 'PROOF', '2026-12-20T09:00:00Z', { proofReference: oneWord }),
    step(other, 'DISPUTE', '2026-12-21T09:00:00Z', reason),
  ],
})

/** That one after new proof, seen by its recipient. */
export const twice = payment(other, ama, {
  ...longPayment,
  id: 'twice',
  history: [
    step(other, 'PROOF', '2026-12-20T09:00:00Z', {
      proofReference: `${oneWord}${oneWord}`,
      note: longName,
    }),
    step(ama, 'DISPUTE', '2026-12-21T09:00:00Z', reason),
    step(other, 'PROOF', '2026-12-22T09:00:00Z', { proofReference: 'MP2' }),
  ],
})

/** More of everything than fits on a page, with long names and large amounts. */
export function fillUp(api: FakeApi) {
  const g = `/groups/${group.id}`
  const longDetails = times(5, (index) => ({
    ...kofisMomo,
    id: `detail-${index}`,
    service: `${oneWord} Bank`,
    number: 'GH99 9999 9999 9999 9999 9999 99999',
    accountName: `${longName} ${oneWord}`,
    changedRecently: index % 2 === 0,
  }))
  const debts = others.map((one) => debt(one, ama, 1_000_000_000_00))
  const page =
    <Item>(items: Item[]) =>
    ({ url }: { url: URL }) =>
      pageOf(
        items,
        Number(url.searchParams.get('page') ?? 0),
        Number(url.searchParams.get('size') ?? 20),
      )
  const longComments = page(
    times(45, (index) =>
      index % 5 === 4
        ? {
            ...deletedComment(others[index % 29]!, 'BY_ADMIN'),
            id: `comment-${index}`,
          }
        : comment(
            others[index % 29]!,
            (index % 2 ? oneWord.repeat(20) : `${longName}\n`.repeat(20)).slice(
              0,
              500,
            ),
            { id: `comment-${index}` },
          ),
    ),
  )
  api.set({
    [`GET ${g}/expenses/${groceries.id}/comments`]: longComments,
    [`GET ${g}/expenses/${taxi.id}/comments`]: longComments,
    [`GET ${g}/settlements/${settlement.id}/comments`]: longComments,
    [`GET ${g}/settlements/${twice.id}/comments`]: longComments,
    'GET /account': {
      ...account,
      phoneNumber: '+233245550134',
      phoneNumberShownIn: times(9, (index) => ({
        id: `group-${index}`,
        name: `${oneWord} ${longName} ${index}`,
      })),
    },
    'GET /account/payment-details': longDetails,
    [`GET ${g}/members/${kofi.userId}/payment-details`]: longDetails,
    'GET /groups': page(
      times(45, (index) => ({
        ...groups[index % 4]!,
        id: `group-${index}`,
        name: `${oneWord} ${longName} ${index}`,
        yourBalance: (index % 3) * 1_000_000_000_00,
      })),
    ),
    'GET /notifications': page(
      times(45, (index) =>
        notification('EXPENSE_ADDED', `${longName} ${oneWord} ${index}`),
      ),
    ),
    [`GET ${g}`]: {
      ...group,
      name: `${oneWord} ${longName}`,
      activeMembers: people,
    },
    [`GET ${g}/members`]: people.map((one, index) => ({
      ...one,
      phoneNumber: index ? '+233205550178' : null,
      phoneNumberShown: index ? null : true,
    })),
    [`GET ${g}/balances`]: {
      ...balancesOf(
        debts,
        others.map((one) => pays(one, ama, 1_000_000_000_00)),
      ),
      onHold: times(9, (index) => ({
        expenseId: taxi.id,
        title: `${oneWord} ${longName} ${index}`,
        expenseDate: '2026-12-26',
        amount: 1_000_000_000_00,
        yourPaid: 0,
        yourShare: 0,
        objectedBy: others
          .slice(0, (index % 3) + 1)
          .map(({ userId, displayName }) => ({ userId, displayName })),
      })),
    },
    [`GET ${g}/expenses/${taxi.id}`]: withObjections(
      expenseDetail(`${oneWord} ${longName}`, {
        id: taxi.id,
        amount: 3_000_000_000_00,
        paid: [[others[1]!, 3_000_000_000_00]],
        shares: people.slice(0, 3).map((one) => [one, 1_000_000_000_00]),
      }),
      objection(ama, `${oneWord} ${longName}`, {
        status: 'ANSWERED',
        answer: `${oneWord} ${longName}`,
        answeredBy: { id: others[1]!.userId, displayName: longName },
        canInsist: true,
      }),
      objection(others[0]!, `${longName} ${oneWord}`, { canAnswer: true }),
    ),
    [`GET ${g}/settlements`]: page(
      times(45, (index) => ({
        ...settlement,
        id: `settlement-${index}`,
        // One for each thing a balance can say.
        ...(index % 3 === 2 && { status: 'DISPUTED' as const }),
        payer: { id: `person-${index % 29}`, displayName: longName },
        recipient: { id: account.id, displayName: account.displayName },
        amount: index % 3 ? 999_999_999_99 : 1_000_000_000_00,
      })),
    ),
    [`GET ${g}/settlements/${twice.id}`]: twice,
    [`GET ${g}/settlements/${refused.id}`]: refused,
    [`GET ${g}/expenses`]: page(
      times(45, (index) =>
        expense(`${oneWord} ${longName} ${index}`, others.slice(0, 5), {
          groupAmount: 1_000_000_000_00,
          commentCount: 120,
        }),
      ),
    ),
    [`GET ${g}/recurring-expenses`]: page(
      times(45, (index) => ({
        ...recurring,
        id: `recurring-${index}`,
        title: `${oneWord} ${longName}`,
      })),
    ),
    [`GET ${g}/join-requests`]: times(12, (index) => ({
      ...wantsToJoin,
      id: `request-${index}`,
      user: { id: `new-${index}`, displayName: `${oneWord} ${longName}` },
    })),
    [`GET ${g}/audit-logs`]: page(
      times(45, (index) => ({
        ...activity('EXPENSE_CREATED', others[index % 29]!, {
          after: { title: `${oneWord} ${longName}` },
        }),
        id: `activity-${index}`,
      })),
    ),
  })
}
