import {
  account,
  ama,
  balancesOf,
  debt,
  expense,
  expenseDetail,
  group,
  groups,
  invite,
  inviteLink,
  kofi,
  pageOf,
  payment,
  settlement,
  step,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`

test.beforeEach(({ page }) => signIn(page))

test('adds an expense, and can undo it', async ({ page, api }) => {
  const cinema = expense('Cinema', [ama], { groupAmount: 9000 })
  const detail = expenseDetail('Cinema', {
    amount: 9000,
    paid: [[ama, 9000]],
    shares: group.activeMembers.map((one) => [one, 3000] as const),
  })
  api.set({
    [`GET ${g}/expenses`]: () => {
      const isThere =
        api.sent.includes(`POST ${g}/expenses`) &&
        !api.sent.includes(`DELETE ${g}/expenses/cinema`)
      return pageOf(isThere ? [cinema] : [])
    },
    [`GET ${g}/expenses/cinema`]: detail,
    [`POST ${g}/expenses`]: detail,
    [`DELETE ${g}/expenses/cinema`]: undefined,
  })
  await page.goto('/')
  await page.getByRole('link', { name: /^Flat 4B/ }).click()
  await page.getByRole('link', { name: 'Add expense' }).first().click()
  await page.getByLabel('How much?').fill('90')
  await page.getByLabel('What for?').fill('Cinema')
  await page.getByRole('button', { name: 'Save expense' }).click()

  await expect(page).toHaveURL(g)
  const row = page.getByRole('main').getByRole('link', { name: /Cinema/ })
  await expect(row).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toBeHidden()
  expect(api.sent).toContain(`DELETE ${g}/expenses/cinema`)
})

test('records a payment', async ({ page, api }) => {
  const sent = payment(ama, kofi, { amount: 6240 })
  api.set({
    [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 6240)]),
    [`GET ${g}/settlements`]: () => pageOf(api.sent.length > 0 ? [sent] : []),
    [`GET ${g}/settlements/${settlement.id}`]: sent,
    [`POST ${g}/settlements`]: sent,
  })
  await page.goto(`${g}/balances`)
  await page.getByRole('link', { name: /^You owe Kofi/ }).click()
  await expect(page.getByLabel('You paid Kofi')).toHaveValue('62.40')
  await page.getByLabel('Reference, like a MoMo ID').fill('MP261226')
  await page.getByRole('button', { name: 'Record payment' }).click()
  await expect(page.getByText(/Sent to Kofi/)).toBeVisible()
  expect(api.sent).toEqual([`POST ${g}/settlements`])
})

test('confirms a payment', async ({ page, api }) => {
  const url = `${g}/settlements/${settlement.id}`
  const settled = payment(kofi, ama, { status: 'CONFIRMED' })
  api.set({
    [`GET ${url}`]: () => (api.sent.length > 0 ? settled : settlement),
    [`POST ${url}/confirm`]: settled,
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'It arrived' }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'Yes, it arrived' }).click()
  await expect(page.getByText('Kofi’s payment is settled')).toBeVisible()
  expect(api.sent).toEqual([`POST ${url}/confirm`])
})

test('sends new proof of a payment that didn’t arrive', async ({
  page,
  api,
}) => {
  const url = `${g}/settlements/${settlement.id}`
  const history = [
    step(ama, 'PROOF', '2026-12-25T09:00:00Z', { proofReference: 'MP1' }),
    step(kofi, 'DISPUTE', '2026-12-26T09:00:00Z', {
      disputeReason: 'Nothing came in.',
    }),
  ]
  const refused = payment(ama, kofi, {
    status: 'DISPUTED',
    disputeReason: 'Nothing came in.',
    proofReference: 'MP1',
    history,
  })
  const again = payment(ama, kofi, {
    disputeReason: 'Nothing came in.',
    proofReference: 'MP2',
    history: [
      ...history,
      step(ama, 'PROOF', '2026-12-27T09:00:00Z', { proofReference: 'MP2' }),
    ],
  })
  const now = () => (api.sent.length > 0 ? again : refused)
  api.set({
    [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 50000)]),
    [`GET ${g}/settlements`]: () => pageOf([now()]),
    [`GET ${url}`]: now,
    [`POST ${url}/proof`]: again,
  })
  await page.goto(`${g}/balances`)
  await page
    .getByRole('link', {
      name: /^You owe Kofi Kofi says your payment of 50 didn’t arrive/,
    })
    .click()
  await page.getByRole('link', { name: 'Send new proof' }).click()
  await page.getByLabel('Reference, like a MoMo ID').fill('MP2')
  await page.getByRole('button', { name: 'Send new proof' }).click()
  await expect(page.getByText(/Sent to Kofi/)).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Kofi hasn’t confirmed your payment yet',
  )
  const steps = page
    .getByRole('region', { name: 'What happened' })
    .getByRole('listitem')
  await expect(steps).toHaveCount(3)
  await expect(steps.first()).toContainText('Reference: MP1')
  expect(api.sent).toEqual([`POST ${url}/proof`])
})

test('creates a group and makes an invite', async ({ page, api }) => {
  api.set({
    'POST /groups': group,
    [`GET ${g}/invites`]: () => ({
      links: api.sent.some((one) => one.endsWith('activate'))
        ? [inviteLink]
        : [],
    }),
    [`POST ${g}/invites/activate`]: inviteLink,
  })
  await page.goto('/groups/new')
  await page.getByLabel('Name').fill('Flat 4B')
  await page.getByRole('button', { name: 'Create group' }).click()
  await expect(page.getByRole('heading', { name: 'Flat 4B' })).toBeVisible()
  await page.goto(`${g}/people`)
  await page.getByRole('button', { name: 'Make a 7-day link' }).click()
  await expect(
    page.getByRole('heading', { name: 'Working links' }),
  ).toBeVisible()
})

test('joins a group with a link', async ({ page, api }) => {
  api.set({
    'GET /groups': pageOf(groups),
    'GET /invites/aB3_x-9': { ...invite, approvalRequired: false },
    'POST /groups/join': group,
  })
  await page.goto('/join/aB3_x-9')
  await page.getByRole('button', { name: /Join/ }).click()
  await expect(page).toHaveURL(g)
  await expect(page.getByRole('heading', { name: 'Flat 4B' })).toBeVisible()
})

test('signs in where the person was going', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.clear()
    sessionStorage.setItem('sessionChecked', 'yes')
  })
  await page.goto(`${g}/balances`)
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByText(account.displayName)).toBeHidden()
})
