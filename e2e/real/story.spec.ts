import { expect, test, type Browser, type Page } from '@playwright/test'

import {
  confirmLeftOvers,
  findGroup,
  owedIn,
  password,
  type Person,
} from './group'

/** Signs someone in on Keycloak's own page, in a window of their own. */
async function signIn(browser: Browser, person: Person): Promise<Page> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill(person)
  await page.getByRole('textbox', { name: 'Password' }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
  return page
}

test('adds an expense, settles it and confirms that', async ({ browser }) => {
  const group = await findGroup()
  await confirmLeftOvers(group.id)
  const g = `/groups/${group.id}`

  const dev = await signIn(browser, 'dev')
  await dev.goto(g)
  await dev.getByRole('link', { name: 'Add expense' }).first().click()
  await dev.getByLabel('How much?').fill('90')
  await dev.getByLabel('What for?').fill('Groceries')
  await dev.getByRole('button', { name: 'Save expense' }).click()
  await expect(dev.getByText('Groceries added')).toBeVisible()
  await expect(dev).toHaveURL(g)

  for (const person of ['alex', 'sam'] as const) {
    const page = await signIn(browser, person)
    await page.goto(`${g}/balances`)
    await page.getByRole('link', { name: /^You owe .*Pay$/ }).click()
    // The form offers all of it, with what an earlier run left unpaid.
    await page
      .getByLabel('Reference, like a MoMo ID')
      .fill(`Test ${new Date().toISOString().slice(0, 16)}`)
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(page.getByText(/^Sent to/)).toBeVisible()
    await page.context().close()

    await dev.goto(`${g}/balances`)
    await dev
      .getByRole('main')
      .getByRole('link', { name: /Check/ })
      .first()
      .click()
    await dev.getByRole('button', { name: 'It arrived' }).click()
    await dev
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Yes, it arrived' })
      .click()
    await expect(dev.getByText(/payment is settled/)).toBeVisible()
  }
  expect(await owedIn(group.id)).toBe(0)
})
