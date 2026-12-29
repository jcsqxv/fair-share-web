import {
  balancesOf,
  currencies,
  flatTotals,
  group,
  groceries,
  kofisMomo,
  pageOf,
  recurring,
  settlement,
  yaw,
} from './data'
import { mockGet } from './mockApi'

/** Answers everything a group's first page asks for, with nothing in it yet. */
export function mockGroup() {
  mockGet('/api/v1/groups/{groupId}', group)
  mockGet('/api/v1/groups/{groupId}/members', [...group.activeMembers, yaw])
  mockGet('/api/v1/groups/{groupId}/members/{userId}/payment-details', [
    kofisMomo,
  ])
  mockGet('/api/v1/groups/{groupId}/balances', balancesOf([]))
  mockGet('/api/v1/groups/{groupId}/balances/totals', flatTotals)
  mockGet('/api/v1/groups/{groupId}/settlements', pageOf([]))
  mockGet('/api/v1/groups/{groupId}/settlements/{settlementId}', settlement)
  mockGet('/api/v1/groups/{groupId}/expenses', pageOf([]))
  mockGet('/api/v1/groups/{groupId}/expenses/{expenseId}', groceries)
  mockGet('/api/v1/groups/{groupId}/expenses/{expenseId}/comments', pageOf([]))
  mockGet(
    '/api/v1/groups/{groupId}/settlements/{settlementId}/comments',
    pageOf([]),
  )
  mockGet('/api/v1/groups/{groupId}/expenses/categories', [])
  mockGet('/api/v1/groups/{groupId}/recurring-expenses', pageOf([]))
  mockGet('/api/v1/groups/{groupId}/recurring-expenses/{id}', recurring)
  mockGet('/api/v1/groups/{groupId}/join-requests', [])
  mockGet('/api/v1/groups/{groupId}/invites', { links: [] })
  mockGet('/api/v1/currencies/supported', currencies)
}
