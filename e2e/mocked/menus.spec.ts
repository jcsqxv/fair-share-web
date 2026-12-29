import AxeBuilder from '@axe-core/playwright'

import { expect, signIn, test } from './fixtures'

for (const [name, button] of [
  ['Notifications', /^Notifications/],
  ['Your account', /your account$/],
] as const)
  for (const colorScheme of ['light', 'dark'] as const)
    test(`the menu ${name} is accessible and fits, ${colorScheme}`, async ({
      page,
    }) => {
      await signIn(page)
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      for (const width of [1280, 390, 320]) {
        await page.setViewportSize({ width, height: 640 })
        await page.goto('/')
        await page.getByRole('button', { name: button }).click()
        const menu = page.getByRole('dialog', { name })
        await expect(menu).toBeFocused()
        await expect(menu).toHaveCSS('opacity', '1')
        const box = (await menu.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        // All of the screen on a phone.
        if (width < 768) expect(box.width).toBe(width)
        const { violations } = await new AxeBuilder({ page })
          .include('[role=dialog]')
          .analyze()
        expect(violations.map(({ id }) => id)).toEqual([])
        await page.keyboard.press('Escape')
        await expect(menu).toBeHidden()
        await expect(page.getByRole('button', { name: button })).toBeFocused()
      }
    })
