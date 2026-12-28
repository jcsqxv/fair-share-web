import { expect, signIn, test } from './fixtures'

// The built stylesheet differs from the source one, so only a browser can tell
// whether a choice reaches the colours.
for (const [choice, device, background] of [
  ['Light', 'dark', 'rgb(255, 255, 255)'],
  ['Dark', 'light', 'rgb(24, 24, 28)'],
] as const)
  test(`${choice} applies on a device set to ${device}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: device })
    await signIn(page)
    await page.goto('/account/appearance')
    await page.getByRole('radio', { name: choice }).check()
    await expect(page.locator('body')).toHaveCSS('background-color', background)
    // And from the start, when the page is opened again.
    await page.reload()
    await expect(page.getByRole('radio', { name: choice })).toBeChecked()
    await expect(page.locator('body')).toHaveCSS('background-color', background)
  })
