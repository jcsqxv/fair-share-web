import {
  account,
  activity,
  ama,
  balancesOf,
  debt,
  expense,
  expenseDetail,
  group,
  groups,
  notification,
  objection,
  pageOf,
  pays,
  recurring,
  settlement,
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

/** More of everything than fits on a page, with long names and large amounts. */
export function fillUp(api: FakeApi) {
  const g = `/groups/${group.id}`
  const debts = others.map((one) => debt(one, ama, 1_000_000_000_00))
  const page =
    <Item>(items: Item[]) =>
    ({ url }: { url: URL }) =>
      pageOf(
        items,
        Number(url.searchParams.get('page') ?? 0),
        Number(url.searchParams.get('size') ?? 20),
      )
  api.set({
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
    [`GET ${g}/members`]: people,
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
        payer: { id: `person-${index % 29}`, displayName: longName },
        recipient: { id: account.id, displayName: account.displayName },
        amount: 1_000_000_000_00,
      })),
    ),
    [`GET ${g}/expenses`]: page(
      times(45, (index) =>
        expense(`${oneWord} ${longName} ${index}`, others.slice(0, 5), {
          groupAmount: 1_000_000_000_00,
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
