import { test as base, expect, type Page } from '@playwright/test'

import {
  account,
  activity,
  ama,
  comment,
  currencies,
  deletedComment,
  esi,
  expense,
  flatBalances,
  flatTotals,
  groceries,
  group,
  groups,
  invite,
  inviteLink,
  joinRequest,
  kofi,
  kofisMomo,
  notification,
  ownDetails,
  pageOf,
  recurring,
  settlement,
  taxi,
  toDo,
  wantsToJoin,
  yaw,
} from '../../src/test/data'
import type { MockError } from '../../src/test/errors'
import { mockEnv } from '../addresses'

/** What the browser's clock says, a day after the newest of the shared data. */
export const today = new Date('2026-12-27T12:00:00Z')

const BLOCKED = 'Blocked by the content policy:'

type Request = { url: URL; body: string | null }
/** A body, or a function that makes one. `undefined` is an answer without one. */
type Answer = object | undefined | ((request: Request) => object | undefined)

/** An error in place of an answer, as the API sends it. */
export class Refusal {
  readonly error: MockError
  constructor(error: MockError) {
    this.error = error
  }
}

/**
 * The API, as far as a test needs it. It answers what `answers` holds, by
 * "GET /groups/{groupId}", and keeps what the person had it do in `sent`.
 */
export class FakeApi {
  readonly sent: string[] = []
  /** Requests nothing was prepared for. A test fails if there are any. */
  readonly unknown: string[] = []
  /** What the content policy stopped. A test fails if there is anything. */
  readonly blocked: string[] = []
  private readonly answers = new Map<string, Answer>()

  constructor() {
    const g = `/groups/${group.id}`
    this.set({
      'GET /account': account,
      'GET /account/payment-details': ownDetails,
      'GET /account/to-do': toDo,
      'GET /account/join-requests': [joinRequest],
      'GET /currencies/supported': currencies,
      'GET /notifications/unread-count': { count: 2 },
      'GET /notifications': ({ url }) =>
        page(
          notifications.filter(
            ({ read }) => !read || url.searchParams.get('read') !== 'false',
          ),
          url,
        ),
      'PATCH /notifications/read-all': { updated: 0 },
      'GET /groups': ({ url }) => page(groups, url),
      'GET /invites/aB3_x-9': invite,
      [`GET ${g}`]: { ...group, joinApprovalRequired: true },
      [`GET ${g}/members/${kofi.userId}/payment-details`]: [kofisMomo],
      [`GET ${g}/balances`]: flatBalances,
      [`GET ${g}/balances/totals`]: flatTotals,
      [`GET ${g}/settlements`]: ({ url }) => page([settlement], url),
      [`GET ${g}/settlements/${settlement.id}`]: settlement,
      [`GET ${g}/settlements/${settlement.id}/comments`]: pageOf(comments),
      [`GET ${g}/expenses`]: ({ url }) => page(expenses, url),
      [`GET ${g}/expenses/categories`]: ['Food', 'Home'],
      [`GET ${g}/expenses/${groceries.id}`]: groceries,
      [`GET ${g}/expenses/${groceries.id}/comments`]: pageOf(comments),
      [`GET ${g}/expenses/${taxi.id}/comments`]: pageOf(comments),
      [`GET ${g}/recurring-expenses`]: ({ url }) => page([recurring], url),
      [`GET ${g}/recurring-expenses/${recurring.id}`]: recurring,
      [`GET ${g}/join-requests`]: [wantsToJoin],
      [`GET ${g}/invites`]: { links: [inviteLink] },
      [`GET ${g}/audit-logs`]: ({ url }) => page(done, url),
      'POST /email/unsubscribe': { unsubscribed: 'REMINDERS' },
    })
  }

  set(answers: Record<string, Answer>) {
    for (const [request, answer] of Object.entries(answers))
      this.answers.set(request, answer)
  }

  async listen(page: Page) {
    await page.route(`${mockEnv.VITE_API_URL}/**`, async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const name = `${request.method()} ${url.pathname.replace('/api/v1', '')}`
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*, Authorization',
        'Access-Control-Allow-Methods': '*',
      }
      if (request.method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers })
      // A page marks what led to it by itself. That isn't something the person
      // did, which is what `sent` is for.
      const isByItself =
        url.searchParams.has('groupId') && name.endsWith('/read-all')
      if (request.method() !== 'GET' && !isByItself) this.sent.push(name)
      if (!this.answers.has(name)) {
        this.unknown.push(name)
        return route.fulfill({ status: 404, headers, json: {} })
      }
      const answer = this.answers.get(name)
      const body =
        typeof answer === 'function'
          ? answer({ url, body: request.postData() })
          : answer
      if (body instanceof Refusal) {
        const { status, ...error } = body.error
        return route.fulfill({ status, headers, json: { error } })
      }
      return body === undefined
        ? route.fulfill({ status: 204, headers })
        : route.fulfill({ status: 200, headers, json: body })
    })
  }
}

const page = <Item>(items: Item[], url: URL) =>
  pageOf(
    items,
    Number(url.searchParams.get('page') ?? 0),
    Number(url.searchParams.get('size') ?? 20),
  )

export const expenses = [
  expense('Groceries', [ama]),
  expense('Electricity', [kofi], { groupAmount: 12000, category: 'Home' }),
  expense('Taxi', [ama, esi], { groupAmount: 6000, expenseDate: '2026-12-24' }),
]

/** Newest first, as the API lists them. */
export const comments = [
  comment(kofi, 'No, from Osu.\nYou two got out at the junction.'),
  deletedComment(esi, 'BY_AUTHOR'),
  deletedComment(yaw, 'BY_ADMIN'),
  comment(ama, 'Was this the one from the airport?', {
    createdAt: '2026-12-25T18:40:00Z',
  }),
]

const notifications = [
  notification('SETTLEMENT_INITIATED', 'Kofi says GHS 50.00 is paid', {
    resourceType: 'SETTLEMENT',
    resourceId: settlement.id,
  }),
  notification('EXPENSE_ADDED', 'Kofi added Electricity', {
    resourceType: 'EXPENSE',
    resourceId: groceries.id,
    read: true,
  }),
]

const done = [
  activity('GROUP_CREATED', ama),
  activity('EXPENSE_CREATED', kofi, { after: { title: 'Electricity' } }),
]

/** Puts a session where the app looks for one, as if the person signed in. */
export async function signIn(
  page: Page,
  // The groups beside every page have tests of their own.
  sidebars: object | string = { isLeftHidden: true },
) {
  await page.addInitScript(
    (chosen) => {
      if (!localStorage.getItem('sidebars'))
        localStorage.setItem('sidebars', chosen)
    },
    typeof sidebars === 'string' ? sidebars : JSON.stringify(sidebars),
  )
  const { VITE_OIDC_AUTHORITY, VITE_OIDC_CLIENT_ID } = mockEnv
  await page.addInitScript(
    ([key, user]) => sessionStorage.setItem(key!, user!),
    [
      `oidc.user:${VITE_OIDC_AUTHORITY}:${VITE_OIDC_CLIENT_ID}`,
      JSON.stringify({
        access_token: 'token',
        token_type: 'Bearer',
        scope: 'openid',
        profile: { sub: 'user', iss: 'issuer', aud: 'client', exp: 0, iat: 0 },
        expires_at: today.getTime() / 1000 + 86_400,
      }),
    ],
  )
}

export const test = base.extend<{ api: FakeApi }>({
  api: [
    async ({ page }, use) => {
      const api = new FakeApi()
      await page.clock.setFixedTime(today)
      await api.listen(page)
      // The photo storage. No test gets as far as the real one.
      await page.route('https://*.r2.cloudflarestorage.com/**', (route) =>
        route.abort(),
      )
      await page.addInitScript((blocked) => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const { effectiveDirective, blockedURI, sourceFile } = event
          console.error(blocked, effectiveDirective, blockedURI, sourceFile)
        })
      }, BLOCKED)
      page.on('console', (message) => {
        if (message.text().startsWith(BLOCKED))
          api.blocked.push(message.text().slice(BLOCKED.length + 1))
      })
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      await use(api)
      expect(api.unknown, 'requests without an answer').toEqual([])
      expect(api.blocked, 'blocked by the content policy').toEqual([])
      expect(problems, 'errors on the page').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
