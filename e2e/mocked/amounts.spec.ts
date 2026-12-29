import type { Locator, Page } from '@playwright/test'

import {
  ama,
  balancesOf,
  debt,
  expenseDetail,
  group,
  kofi,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`

test.beforeEach(({ page }) => signIn(page))

const large = (page: Page) => page.getByLabel('How much?')

/** The amount of the expense, or what one person's share of it is. */
const fields = {
  'the large amount': async (page: Page) => {
    await page.goto(`${g}/expenses/new`)
    return large(page)
  },
  'a share': async (page: Page) => {
    await page.goto(`${g}/expenses/new`)
    await page.getByRole('button', { name: /^Shared by / }).click()
    await page.getByText('Exact amounts').click()
    return page.getByRole('textbox', { name: 'Kofi' })
  },
}

/** Selects from one place to another, or only puts the cursor there. */
const select = (field: Locator, start: number, end = start) =>
  field.evaluate(
    (input: HTMLInputElement, at) => {
      input.focus()
      input.setSelectionRange(...at)
    },
    [start, end] as [number, number],
  )

/** Checks what a field shows, with a "|" where its cursor is. */
const expectField = (field: Locator, expected: string) =>
  expect
    .poll(() =>
      field.evaluate((input: HTMLInputElement) => {
        const { value, selectionStart, selectionEnd } = input
        if (selectionStart !== selectionEnd) return 'something is selected'
        return `${value.slice(0, selectionStart!)}|${value.slice(selectionStart!)}`
      }),
    )
    .toBe(expected)

/** Really copies and pastes, by way of the title. */
async function paste(page: Page, field: Locator, text: string) {
  const title = page.getByLabel('What for?')
  await title.fill(text)
  await title.press('ControlOrMeta+a')
  await title.press('ControlOrMeta+x')
  await expect(title).toHaveValue('')
  await field.press('ControlOrMeta+a')
  await field.press('ControlOrMeta+v')
}

for (const [name, open] of Object.entries(fields)) {
  test.describe(name, () => {
    test('gets commas while typing, and keeps the cursor', async ({ page }) => {
      const field = await open(page)
      await field.pressSequentially('1234567')
      await expectField(field, '1,234,567|')
      await field.pressSequentially('.891')
      await expectField(field, '1,234,567.891|')
      await field.press('Backspace')

      await select(field, 3)
      await field.press('0')
      await expectField(field, '12,0|34,567.89')
      await field.press('5')
      await expectField(field, '120,5|34,567.89')
    })

    test('deletes across a comma', async ({ page }) => {
      const field = await open(page)
      await field.pressSequentially('1234567')
      await select(field, 6)
      await field.press('Backspace')
      await expectField(field, '123|,567')
      await field.press('Delete')
      await expectField(field, '12,3|67')
      await select(field, 3)
      await field.press('Backspace')
      await expectField(field, '1|,367')
    })

    test('replaces and cuts what is selected', async ({ page }) => {
      const field = await open(page)
      await field.pressSequentially('1234567')
      await select(field, 2, 7)
      await field.press('9')
      await expectField(field, '1,9|67')
      await select(field, 1, 3)
      await field.press('ControlOrMeta+x')
      await expectField(field, '1|67')
    })

    test('takes what is pasted', async ({ page }) => {
      const field = await open(page)
      await paste(page, field, '1234567.89')
      await expectField(field, '1,234,567.89|')
      await paste(page, field, '1,234.50')
      await expectField(field, '1,234.50|')
      await paste(page, field, '12,50')
      await expectField(field, '12,50|')
      await field.press('0')
      await expectField(field, '12,500|')
    })

    test('undoes and redoes', async ({ page }) => {
      const field = await open(page)
      await field.pressSequentially('12345')
      await select(field, 3)
      await field.press('Backspace')
      await expectField(field, '1|,345')
      await field.press('ControlOrMeta+z')
      await expectField(field, '12|,345')
      await field.press('ControlOrMeta+z')
      await expectField(field, '1,234|')
      await field.press('ControlOrMeta+Shift+z')
      await expectField(field, '12,345|')
      await field.press('6')
      await expectField(field, '123,456|')
      await field.press('ControlOrMeta+Shift+z')
      await expectField(field, '123,456|')
    })

    test('stops at the largest amount, with the cursor where it was', async ({
      page,
    }) => {
      const field = await open(page)
      await field.pressSequentially('9999999999')
      await select(field, 5)
      await field.press('1')
      await expectField(field, '9,999|,999,999')
      await field.press('Backspace')
      await expectField(field, '999|,999,999')
    })
  })
}

test('only a comma that was typed is unclear', async ({ page }) => {
  await page.goto(`${g}/expenses/new`)
  const field = large(page)
  await field.pressSequentially('1234')
  const currency = page.getByLabel('Currency')
  for (const code of ['JPY', 'KWD']) {
    await currency.selectOption(code)
    await expect(field).toHaveValue('1,234')
    await expect(field).not.toHaveAttribute('aria-invalid')
  }

  await paste(page, field, '1,234')
  await expect(field).toHaveValue('1,234')
  await page.getByLabel('What for?').focus()
  await expect(field).toHaveAccessibleDescription(/^Leave out commas/)
  await currency.selectOption('JPY')
  await expect(field).not.toHaveAttribute('aria-invalid')

  await paste(page, field, '12,50')
  await page.getByLabel('What for?').focus()
  await expect(field).toHaveAccessibleDescription(/^Leave out commas/)
})

test('sends the amounts without the commas', async ({ page, api }) => {
  let sent: unknown
  const rent = expenseDetail('Rent', {
    amount: 123456789,
    paid: [[ama, 123456789]],
    shares: [
      [ama, 23456789],
      [kofi, 100000000],
    ],
  })
  api.set({
    [`GET ${g}/expenses/${rent.id}`]: rent,
    [`POST ${g}/expenses`]: ({ body }) => {
      sent = JSON.parse(body ?? '')
      return rent
    },
  })
  const share = await fields['a share'](page)
  await share.pressSequentially('1000000')
  await large(page).pressSequentially('1234567.89')
  await page.getByLabel('What for?').fill('Rent')
  await page.getByRole('button', { name: 'Save expense' }).click()
  await expect
    .poll(() => sent)
    .toMatchObject({
      amount: 123456789,
      splits: expect.arrayContaining([
        { userId: kofi.userId, amount: 100000000 },
      ]) as unknown,
    })
})

test('an amount typed back isn’t unsaved work', async ({ page, api }) => {
  api.set({ [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 123450)]) })
  await page.goto(`${g}/balances`)
  await page.getByRole('link', { name: /^You owe Kofi/ }).click()
  const field = page.getByLabel('You paid Kofi')
  await expect(field).toHaveValue('1,234.50')
  await select(field, '1,234.50'.length)
  for (const key of ['Backspace', 'Backspace', '5', '0']) await field.press(key)
  await expectField(field, '1,234.50|')
  await page.goBack()
  await expect(page).toHaveURL(`${g}/balances`)
})

for (const [size, width, text] of [
  ['a computer', 1280, '100%'],
  ['a phone', 390, '100%'],
  ['a phone with text twice as large', 390, '200%'],
] as const)
  test(`a long amount fits on ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const share = await fields['a share'](page)
    await page.evaluate((fontSize) => {
      document.documentElement.style.fontSize = fontSize
    }, text)
    for (const field of [large(page), share]) {
      for (const [typed, shown] of [
        ['9999999999.99', '9,999,999,999.99'],
        ['10000000000.00', '10,000,000,000.00'],
      ] as const) {
        await field.fill(typed)
        await expect(field).toHaveValue(shown)
        const over = await field.evaluate(
          (input) => input.scrollWidth - input.clientWidth,
        )
        expect(over).toBeLessThanOrEqual(0)
      }
    }
  })
