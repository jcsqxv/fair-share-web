import type { components, paths } from '../../src/api/schema'

type Schemas = components['schemas']

export const people = ['dev', 'alex', 'sam'] as const
export type Person = (typeof people)[number]

export const password = 'dev-password'
const groupName = 'End-to-end tests'

async function tokenOf(username: Person): Promise<string> {
  const response = await fetch(
    'http://localhost:8080/realms/fairshare-dev/protocol/openid-connect/token',
    {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'fairshare-api',
        username,
        password,
      }),
    },
  )
  if (!response.ok) throw new Error(`Keycloak refused ${username}`)
  return ((await response.json()) as { access_token: string }).access_token
}

/** Calls the API as one of the people. */
export async function apiAs(person: Person) {
  const token = await tokenOf(person)
  return async <Body>(
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    body?: object,
  ): Promise<Body> => {
    const response = await fetch(`http://localhost:8186/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    })
    const text = await response.text()
    if (!response.ok)
      throw new Error(`${method} ${path}: ${response.status} ${text}`)
    return (text ? JSON.parse(text) : undefined) as Body
  }
}

type Groups =
  paths['/api/v1/groups']['get']['responses'][200]['content']['application/json']

/**
 * The one group these tests share, with all three people in it. Made only if
 * it's missing, as someone can join just ten groups an hour.
 */
export async function findGroup(): Promise<Schemas['GroupDetailDTO']> {
  const dev = await apiAs('dev')
  let id: string | undefined
  for (let page = 0, pages = 1; page < pages && !id; page++) {
    const groups = await dev<Groups>('GET', `/groups?size=100&page=${page}`)
    pages = groups.page.totalPages
    id = groups.content.find(
      ({ name, status }) => name === groupName && status === 'ACTIVE',
    )?.id
  }
  id ??= (
    await dev<Schemas['GroupDetailDTO']>('POST', '/groups', {
      name: groupName,
      currency: 'GHS',
      description: 'Used by the tests of the web app. Please leave it here.',
    })
  ).id
  const { activeMembers } = await dev<Schemas['GroupDetailDTO']>(
    'GET',
    `/groups/${id}`,
  )
  const members = new Set(activeMembers.map(({ userId }) => userId))
  let code: string | undefined
  for (const person of ['alex', 'sam'] as const) {
    const api = await apiAs(person)
    const { id: userId } = await api<Schemas['UserDetailDTO']>(
      'GET',
      '/account',
    )
    if (members.has(userId)) continue
    if (!code) {
      await dev('PATCH', `/groups/${id}`, { joinApprovalRequired: false })
      const { url } = await dev<Schemas['GroupInviteEntryDTO']>(
        'POST',
        `/groups/${id}/invites/activate`,
        { duration: 'SIX_HOURS' },
      )
      code = url!.split('/').at(-1)!
    }
    await api('POST', '/groups/join', { code })
  }
  return dev('GET', `/groups/${id}`)
}

/** Confirms what an earlier run left waiting, so that it can't be in the way. */
export async function confirmLeftOvers(groupId: string) {
  const dev = await apiAs('dev')
  const { id } = await dev<Schemas['UserDetailDTO']>('GET', '/account')
  const { content } = await dev<{ content: Schemas['SettlementDTO'][] }>(
    'GET',
    `/groups/${groupId}/settlements?status=PENDING&size=100`,
  )
  for (const one of content.filter(({ recipient }) => recipient.id === id))
    await dev('POST', `/groups/${groupId}/settlements/${one.id}/confirm`)
}

/** What everyone still owes in the group, in minor units. */
export async function owedIn(groupId: string): Promise<number> {
  const dev = await apiAs('dev')
  const { raw } = await dev<Schemas['BalanceSummaryDTO']>(
    'GET',
    `/groups/${groupId}/balances`,
  )
  return raw.reduce((total, { amount }) => total + amount, 0)
}
