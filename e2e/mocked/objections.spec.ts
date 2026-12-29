import type { components } from '../../src/api/schema'
import {
  ama,
  esi,
  flatBalances,
  groceries as withComments,
  group,
  kofi,
  objection,
  taxi as taxiWithComments,
  withObjections,
} from '../../src/test/data'
import { errors } from '../../src/test/errors'
import { expect, Refusal, signIn, test } from './fixtures'

type Expense = components['schemas']['ExpenseDetailDTO']

// Without the field for comments, so that the only one is about the objection.
const groceries = { ...withComments, canComment: false }
const taxi = { ...taxiWithComments, canComment: false }

const url = `/groups/${group.id}/expenses/${taxi.id}`
const steps = `${url}/objections/objection-of-${ama.userId}`
const user = ({ userId, displayName }: typeof kofi) => ({
  id: userId,
  displayName,
})
const why = 'I walked home that evening.'

test.beforeEach(({ page }) => signIn(page))

test('objects, gets an answer, says no, and then yes', async ({
  page,
  api,
}) => {
  let now: Expense = taxi
  const become = (next: Expense) => () => (now = next)
  const open = objection(ama, why)
  const answered = {
    ...open,
    status: 'ANSWERED',
    answer: 'You got out at the junction, remember?',
    answeredBy: user(kofi),
    canInsist: true,
  } as const
  const insisted = {
    ...answered,
    status: 'INSISTED',
    canInsist: false,
    insistedAt: '2026-12-27T11:00:00Z',
  } as const
  api.set({
    [`GET ${url}`]: () => now,
    [`POST ${url}/objections`]: become(withObjections(taxi, open)),
    [`POST ${steps}/insist`]: become(withObjections(taxi, insisted)),
    [`POST ${steps}/accept`]: become({ ...taxi, canObject: false }),
  })
  await page.goto(url)
  const changes = page.getByRole('region', { name: 'What it changes' })
  await expect(changes).toContainText('You owe')
  await page.getByRole('button', { name: 'This isn’t right' }).click()
  await page.getByRole('textbox').fill(why)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('region', { name: 'Your 30.00 is on hold' }),
  ).toContainText(`“${why}”`)
  await expect(changes).toContainText('On hold for you')

  now = withObjections(taxi, answered)
  await page.reload()
  await expect(
    page.getByRole('region', { name: 'Kofi answered you' }),
  ).toContainText('You got out at the junction')
  await page.getByRole('button', { name: 'Still not right' }).click()
  const own = page.getByRole('region', { name: 'Your 30.00 is on hold' })
  await expect(own).toContainText('You said it still isn’t right')

  await own.getByRole('button', { name: 'It’s right after all' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('so you owe Kofi 30.00')
  await dialog.getByRole('button', { name: 'Yes, it’s right' }).click()
  await expect(changes).toContainText('You owe')
  await expect(own).toBeHidden()
  expect(api.sent).toEqual([
    `POST ${url}/objections`,
    `POST ${steps}/insist`,
    `POST ${steps}/accept`,
  ])
})

test('answers someone who objects', async ({ page, api }) => {
  const home = `/groups/${group.id}/expenses/${groceries.id}`
  const kofis = objection(kofi, 'I was away that week.', { canAnswer: true })
  let now = withObjections(groceries, kofis)
  api.set({
    [`GET ${home}`]: () => now,
    [`POST ${home}/objections/${kofis.id}/answer`]: () =>
      (now = withObjections(groceries, {
        ...kofis,
        status: 'ANSWERED',
        answer: 'The receipt is here.',
        answeredBy: user(ama),
        canAnswer: false,
      })),
    [`GET /groups/${group.id}/balances`]: {
      ...flatBalances,
      onHold: [
        {
          expenseId: groceries.id,
          title: 'Groceries',
          expenseDate: '2026-12-26',
          amount: 10000,
          yourPaid: 10000,
          yourShare: 0,
          objectedBy: [{ userId: kofi.userId, displayName: kofi.displayName }],
        },
      ],
    },
  })
  await page.goto(`/groups/${group.id}/balances`)
  const row = page.getByRole('link', { name: /^Groceries/ })
  await expect(row).toContainText('“I was away that week.”')
  await row.click()
  await page.getByRole('button', { name: 'Answer Kofi' }).click()
  await page.getByRole('textbox').fill('The receipt is here.')
  await page.getByRole('button', { name: 'Send my answer' }).click()
  await expect(
    page.getByRole('region', { name: 'Kofi says this isn’t right' }),
  ).toContainText('You answered: “The receipt is here.”')
})

test('shows a change made meanwhile, and keeps what was written', async ({
  page,
  api,
}) => {
  const versions: unknown[] = []
  let now: Expense = taxi
  const changed: Expense = {
    ...taxi,
    title: 'Taxi for two',
    version: 2,
    splits: taxi.splits.map((one) => ({
      ...one,
      groupAmount: one.userId === esi.userId ? 0 : 4500,
    })),
  }
  api.set({
    [`GET ${url}`]: () => now,
    [`POST ${url}/objections`]: ({ body }) => {
      const { version } = JSON.parse(body ?? '') as { version: number }
      versions.push(version)
      if (version === 1) {
        now = changed
        return new Refusal(errors.editConflict)
      }
      return (now = withObjections(changed, objection(ama, why)))
    },
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'This isn’t right' }).click()
  await page.getByRole('textbox').fill(why)
  const send = page.getByRole('button', { name: 'Put my share on hold' })
  await send.click()
  await expect(page.getByRole('alert')).toContainText(
    'This expense was changed in the meantime',
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Taxi for two',
  )
  await expect(page.getByRole('textbox')).toHaveValue(why)
  await expect(page.getByText(/^Your 45\.00 goes on hold/)).toBeVisible()

  await send.click()
  await expect(
    page.getByRole('region', { name: 'Your 45.00 is on hold' }),
  ).toBeVisible()
  expect(versions).toEqual([1, 2])
})
