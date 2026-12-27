import { balancesOf, group, pageOf, yaw } from './data'
import { mockGet } from './mockApi'

/** Answers everything a group's first page asks for, with nothing in it yet. */
export function mockGroup() {
  mockGet('/api/v1/groups/{groupId}', group)
  mockGet('/api/v1/groups/{groupId}/members', [...group.activeMembers, yaw])
  mockGet('/api/v1/groups/{groupId}/balances', balancesOf([]))
  mockGet('/api/v1/groups/{groupId}/settlements', pageOf([]))
  mockGet('/api/v1/groups/{groupId}/expenses', pageOf([]))
  mockGet('/api/v1/groups/{groupId}/expenses/categories', [])
}
