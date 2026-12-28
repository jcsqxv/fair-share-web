import { group } from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const home = `/groups/${group.id}`
const add = `${home}/expenses/new`

test('Back asks before it throws away a form, every time', async ({ page }) => {
  await signIn(page)
  // Short, so there is something to scroll.
  await page.setViewportSize({ width: 1280, height: 500 })
  await page.goto(home)
  await page.getByRole('link', { name: 'Add expense' }).click()
  const title = page.getByLabel('What for?')
  await title.fill('Groceries')
  await page.getByRole('button', { name: /^Note / }).click()
  await page.getByRole('textbox', { name: 'Note' }).fill('From the market')
  await page.evaluate(() => window.scrollTo(0, 200))
  const scrolled = () => page.evaluate(() => window.scrollY)
  const was = await scrolled()
  expect(was).toBeGreaterThan(0)

  const question = page.getByRole('alertdialog', {
    name: 'Leave without saving?',
  })
  for (const _ of [1, 2]) {
    await page.goBack()
    await expect(question).toBeVisible()
    await question.getByRole('button', { name: 'Keep editing' }).click()
    await expect(question).toBeHidden()
    await expect(page).toHaveURL(add)
    await expect(title).toHaveValue('Groceries')
    await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue(
      'From the market',
    )
    expect(await scrolled()).toBe(was)
  }

  await page.goBack()
  await question.getByRole('button', { name: 'Leave' }).click()
  await expect(page).toHaveURL(home)
  await expect(question).toBeHidden()
})

test('a reload gets the browser’s own question', async ({ page }) => {
  await signIn(page)
  await page.goto(add)
  await page.getByLabel('What for?').fill('Groceries')
  const asked = page.waitForEvent('dialog')
  void page.evaluate(() => window.location.reload())
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await expect(page.getByLabel('What for?')).toHaveValue('Groceries')
})
