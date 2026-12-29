import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import {
  account,
  expense,
  ama,
  group,
  groups,
  pageOf,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`
const wide = { width: 1710, height: 900 }
const laptop = { width: 1280, height: 800 }
const narrow = { width: 900, height: 800 }
const phone = { width: 390, height: 800 }

const left = (page: Page) =>
  page.getByRole('navigation', { name: 'Your groups' })
const right = (page: Page) =>
  page.getByRole('complementary', { name: 'Activity or balances' })
const groupsButton = (page: Page) =>
  page.getByRole('button', { name: 'Groups', exact: true })
const sideButton = (page: Page) =>
  page.getByRole('button', { name: 'Activity or balances' })
const edge = (page: Page, name: RegExp) => page.getByRole('separator', { name })
const widthOf = async (page: Page, side: 'left' | 'right') =>
  Math.round(
    (await (side === 'left' ? left(page) : right(page)).boundingBox())!.width,
  )
/** Where the page itself starts and ends. */
const mainOf = async (page: Page) => {
  const { x, width } = (await page.getByRole('main').boundingBox())!
  return [Math.round(x), Math.round(x + width)]
}

async function open(page: Page, path = g, sidebars: object | string = {}) {
  await signIn(page, sidebars)
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

const many = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    ...groups[index % 3]!,
    id: index === 40 ? group.id : `group-${index}`,
    name: `Group ${String(count - index).padStart(2, '0')}`,
  }))

test.beforeEach(({ page }) => page.setViewportSize(laptop))

test('switches between open, collapsed and hidden, and remembers it', async ({
  page,
}) => {
  await open(page)
  await expect(left(page).getByRole('link')).toHaveText([
    /^Home/,
    /^Flat 4B/,
    /^Lisbon trip/,
    /^Office lunch/,
  ])
  await expect(
    left(page).getByRole('link', { name: /^Flat 4B/ }),
  ).toHaveAccessibleName(/2 need you, you are owed GHS\s140\.00/)
  await expect(
    left(page).getByRole('link', { name: /^Flat 4B/ }),
  ).toHaveAttribute('aria-current', 'page')
  await left(page).getByRole('button', { name: 'Archived, 1' }).click()
  await expect(left(page).getByRole('link', { name: /^Beach/ })).toBeVisible()
  await expect.poll(() => mainOf(page)).toEqual([270, 1280])

  // With the keyboard, as Safari gives a pressed button no focus.
  await left(page).getByRole('button', { name: 'Collapse' }).press('Enter')
  await expect.poll(() => mainOf(page)).toEqual([72, 1280])
  await expect(left(page).getByRole('button', { name: 'Expand' })).toBeFocused()
  await expect(left(page).getByRole('link', { name: /^Beach/ })).toHaveCount(0)

  await groupsButton(page).click()
  await expect(left(page)).toHaveCount(0)
  await expect.poll(() => mainOf(page)).toEqual([0, 1280])
  await page.reload()
  await expect(groupsButton(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(left(page)).toHaveCount(0)

  await groupsButton(page).click()
  await expect.poll(() => mainOf(page)).toEqual([72, 1280])
  await left(page).getByRole('button', { name: 'Expand' }).click()
  await expect.poll(() => mainOf(page)).toEqual([270, 1280])
})

test('collapsed, says the name of a group and nothing else', async ({
  page,
}) => {
  await open(page, g, { isLeftCollapsed: true })
  const tip = page.locator('[data-slot=tip]')
  const link = left(page).getByRole('link', { name: /^Lisbon trip/ })
  await link.hover()
  await expect(tip).toHaveText('Lisbon trip')
  await page.mouse.move(700, 400)
  await expect(tip).toHaveCount(0)
  // Safari's Tab leaves links out, but its focus says it came from the keys.
  await page.keyboard.press('Shift')
  await link.focus()
  await expect(tip).toHaveText('Lisbon trip')
})

test('keeps many groups in order, searchable and in sight', async ({
  page,
  api,
}) => {
  api.set({ 'GET /groups': pageOf(many(50), 0, 100) })
  await open(page)
  const here = left(page).getByRole('link', { name: /^Group 10/ })
  await expect(here).toHaveAttribute('aria-current', 'page')
  await expect(here).toBeInViewport()
  await expect(left(page).getByRole('link').nth(1)).toHaveText(/^Group 01/)
  const collapse = left(page).getByRole('button', { name: 'Collapse' })
  await expect(collapse).toBeInViewport()
  const search = left(page).getByRole('searchbox', {
    name: 'Search your groups',
  })
  await search.fill('group 33')
  await expect(left(page).getByRole('link')).toHaveText([/^Home/, /^Group 33/])
  await search.fill('nothing')
  await expect(left(page).getByText('No groups match “nothing”')).toBeVisible()
  await collapse.click()
  await expect(search).toHaveCount(0)
})

test('shows its hint once', async ({ page, api }) => {
  api.set({
    'GET /account': {
      ...account,
      seen: account.seen.filter((name) => name !== 'hint-sidebar'),
    },
    'PUT /account/seen/hint-sidebar': undefined,
  })
  await open(page, '/')
  const hint = left(page).getByText('Your groups, always at hand')
  await expect(hint).toBeVisible()
  await left(page).getByRole('button', { name: 'Got it' }).click()
  await expect(hint).toHaveCount(0)
  await expect(left(page).getByRole('link', { name: /^Home/ })).toBeFocused()
  expect(api.sent).toEqual(['PUT /account/seen/hint-sidebar'])
})

test('has activity or balances in a group only, and loads them once seen', async ({
  page,
}) => {
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'GET')
      asked.push(new URL(request.url()).pathname.split('/').at(-1)!)
  })
  await open(page, '/')
  await expect(sideButton(page)).toHaveCount(0)
  await left(page)
    .getByRole('link', { name: /^Flat 4B/ })
    .click()
  await expect(page).toHaveURL(g)
  await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()
  // What Home loaded does for the sidebar too.
  expect(asked.filter((name) => name === 'groups')).toHaveLength(1)
  expect(asked.filter((name) => name === 'to-do')).toHaveLength(1)
  expect(asked).not.toContain('audit-logs')

  await sideButton(page).click()
  await expect(right(page).getByText('Kofi added Electricity')).toBeVisible()
  // Without room for both, the left one makes way.
  await expect.poll(() => mainOf(page)).toEqual([72, 920])
  await right(page).getByRole('button', { name: 'Activity' }).click()
  await page.getByRole('menuitemradio', { name: 'Balances' }).click()
  await expect(right(page).getByText('Kofi owes you')).toBeVisible()
  await expect(right(page).getByText('Kofi says it’s paid')).toBeVisible()

  // It wasn't a choice, so with more room it opens again.
  await page.setViewportSize(wide)
  await expect.poll(() => mainOf(page)).toEqual([270, 1350])
  await page.reload()
  await expect(right(page).getByText('Kofi owes you')).toBeVisible()
  await sideButton(page).click()
  await expect.poll(() => mainOf(page)).toEqual([270, 1710])
  await expect(right(page)).toHaveCount(0)
})

test('changes its size with the mouse and the keyboard', async ({ page }) => {
  await page.setViewportSize(wide)
  await open(page, g, { isRightOpen: true })
  const first = edge(page, /your groups/)
  await expect(first).toHaveAttribute('aria-valuetext', '270 px')
  const drag = async (from: number, to: number) => {
    await page.mouse.move(from, 500)
    await page.mouse.down()
    await page.mouse.move((from + to) / 2, 500)
    await page.mouse.move(to, 500)
  }
  await drag(270, 330)
  await expect.poll(() => widthOf(page, 'left')).toBe(330)
  await page.mouse.move(900, 500)
  await expect(first).toHaveAttribute('aria-valuetext', '400 px, the widest')
  await page.mouse.up()
  await page.mouse.move(1000, 500)
  expect(await widthOf(page, 'left')).toBe(400)
  await page.reload()
  await expect.poll(() => widthOf(page, 'left')).toBe(400)
  await first.dblclick()
  await expect.poll(() => widthOf(page, 'left')).toBe(270)

  await first.focus()
  await page.keyboard.press('ArrowRight')
  await expect(first).toHaveAttribute('aria-valuenow', '280')
  await page.keyboard.press('Home')
  await expect(first).toHaveAttribute('aria-valuenow', '220')

  const second = edge(page, /activity or balances/)
  await second.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(second).toHaveAttribute('aria-valuenow', '370')
  await page.keyboard.press('End')
  await expect(second).toHaveAttribute('aria-valuenow', '560')
  await page.keyboard.press('Home')
  await expect(second).toHaveAttribute('aria-valuenow', '300')
  await expect.poll(() => mainOf(page)).toEqual([220, 1410])
})

test('pressing the edge as a page starts to move opens nothing', async ({
  page,
}) => {
  await page.setViewportSize(wide)
  await open(page, g, { leftWidth: 400 })
  const row = page.getByRole('main').getByRole('link', { name: /Groceries/ })
  await expect(row).toBeVisible()
  const { y, height } = (await row.boundingBox())!
  // For a frame it counts as moving while presses still land.
  await page.evaluate(() => {
    const root = document.documentElement
    const matches = root.matches.bind(root)
    Object.assign(root, {
      matches: (words: string) =>
        words === ':active-view-transition' || matches(words),
    })
    setTimeout(() => Reflect.deleteProperty(root, 'matches'), 1000)
  })
  // The edge leaves the pointer, which is then above the row.
  await page.mouse.dblclick(400, y + height / 2)
  await expect(edge(page, /your groups/)).toHaveAttribute(
    'aria-valuenow',
    '270',
  )
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(g)
})

test('lies over the page where there is no room beside it', async ({
  page,
}) => {
  await page.setViewportSize(narrow)
  await open(page)
  await expect.poll(() => mainOf(page)).toEqual([72, 900])
  const over = page.getByRole('dialog', { name: 'Your groups' })
  const expand = page.getByRole('button', { name: 'Expand' })
  await expand.click()
  await expect(over.getByRole('link', { name: /^Lisbon/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(over).toHaveCount(0)
  await expect(expand).toBeFocused()

  await expand.click()
  await expect(over.getByRole('link', { name: /^Home/ })).toBeFocused()
  // In its place, as nobody clicks within its first milliseconds.
  await expect.poll(async () => (await over.boundingBox())!.x).toBe(0)
  await page.mouse.click(700, 400)
  await expect(over).toHaveCount(0)
  await expect(expand).toBeFocused()

  await sideButton(page).click()
  const side = page.getByRole('dialog', { name: 'Activity or balances' })
  await expect(side.getByText('Kofi added Electricity')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(side).toHaveCount(0)
  await expect(sideButton(page)).toBeFocused()

  await expand.click()
  await over.getByRole('link', { name: /^Home/ }).click()
  await expect(page).toHaveURL('/')
  await expect(over).toHaveCount(0)
  // Nothing of it was a choice to remember.
  await page.setViewportSize(laptop)
  await expect.poll(() => mainOf(page)).toEqual([270, 1280])
})

for (const viewport of [laptop, narrow])
  test(`asks before a group replaces an unsaved form, ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await open(page, `${g}/expenses/new`)
    const title = page.getByLabel('What for?')
    await title.fill('Groceries')
    const choose = async () => {
      if (viewport === narrow)
        await page.getByRole('button', { name: 'Expand' }).click()
      await left(page)
        .getByRole('link', { name: /^Flat 4B/ })
        .click()
    }
    const question = page.getByRole('alertdialog', {
      name: 'Leave without saving?',
    })
    await choose()
    await question.getByRole('button', { name: 'Keep editing' }).click()
    await expect(question).toHaveCount(0)
    await expect(title).toHaveValue('Groceries')
    await choose()
    await question.getByRole('button', { name: 'Leave' }).click()
    await expect(page).toHaveURL(g)
  })

test('leaves no room for them on a page without', async ({ page }) => {
  await open(page, '/nowhere')
  expect(await mainOf(page)).toEqual([0, 1280])
})

test('leaves no room for them when the session is over', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('sessionChecked', 'yes')
    sessionStorage.setItem('oidc.user:', 'over')
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  expect(await mainOf(page)).toEqual([0, 1280])
})

test('has none on the tour, or beside a page with one message', async ({
  page,
}) => {
  await open(page, '/tour')
  await expect(groupsButton(page)).toHaveCount(0)
  await page.goto('/join/aB3_x-9')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(left(page)).toHaveCount(0)
  expect(await mainOf(page)).toEqual([0, 1280])
})

for (const [name, sidebars, viewport] of [
  ['by default', {}, laptop],
  ['broken', '{"leftWidth":"a"', laptop],
  ['collapsed', { isLeftCollapsed: true }, laptop],
  ['hidden', { isLeftHidden: true, isRightOpen: true }, laptop],
  ['wide', { leftWidth: 400, isRightOpen: true, rightWidth: 560 }, wide],
  ['too wide for both', { leftWidth: 400, isRightOpen: true }, laptop],
  ['narrow', { isRightOpen: true }, narrow],
] as const)
  test(`is there before the app, in the same size: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await signIn(page, sidebars)
    let arrive = () => {}
    const arrived = new Promise<void>((resolve) => (arrive = resolve))
    await page.route('**/assets/*.js', async (route) => {
      await arrived
      await route.continue()
    })
    await page.goto(g, { waitUntil: 'commit' })
    await expect(page.locator('#opening main')).toBeAttached()
    const logoOf = async () =>
      Math.round(
        (await page
          .locator('header svg[viewBox="0 0 100 100"]')
          .first()
          .boundingBox())!.x,
      )
    const before = [...(await mainOf(page)), await logoOf()]
    arrive()
    await expect(page.getByRole('heading', { name: 'Flat 4B' })).toBeVisible()
    expect([...(await mainOf(page)), await logoOf()]).toEqual(before)
  })

test('moves for about 200 ms, and not at all for who asked for that', async ({
  page,
}) => {
  await open(page)
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((one) => one instanceof CSSTransition)
        .filter(({ transitionProperty }) =>
          /width|margin/.test(transitionProperty),
        )
        .map(({ effect }) => effect!.getTiming().duration),
    )
  const press = () =>
    left(page)
      .getByRole('button', { name: /Collapse|Expand/ })
      .evaluate(async (button: HTMLElement) => {
        button.click()
        await new Promise((resolve) => requestAnimationFrame(resolve))
      })
  await press()
  const times = await moving()
  expect(times.length).toBeGreaterThan(0)
  expect(new Set(times)).toEqual(new Set([200]))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(moving).toEqual([])
  await press()
  expect(await moving()).toEqual([])
})

test('drags smoothly beside 200 expenses', async ({
  page,
  api,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one browser is enough to time')
  const all = Array.from({ length: 200 }, (_, index) => ({
    ...expense(`Expense ${index}`, [ama]),
    id: `expense-${index}`,
  }))
  api.set({ [`GET ${g}/expenses`]: pageOf(all, 0, 200) })
  await page.setViewportSize(wide)
  await open(page, g, { isRightOpen: true })
  await expect(page.getByRole('link', { name: /Expense 199/ })).toBeAttached()
  // How long the page takes to lay itself out again for each step of a drag.
  const times = await page.evaluate(async () => {
    const edge = document.querySelector<HTMLElement>('[role=separator]')!
    const times: number[] = []
    for (let step = 0; step < 40; step++) {
      const start = performance.now()
      const key = step % 20 < 10 ? 'ArrowRight' : 'ArrowLeft'
      edge.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await Promise.resolve()
      void document.querySelector('main')!.offsetHeight
      times.push(performance.now() - start)
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return times.toSorted((a, b) => a - b)
  })
  // It takes less than 10. The rest is for a busy machine.
  expect(times[20]).toBeLessThan(80)
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true })
  test.beforeEach(({ page }) => page.setViewportSize(phone))
  const sheet = (page: Page) =>
    page.getByRole('dialog', { name: 'Your groups' })
  const name = (page: Page) => page.getByRole('button', { name: 'Flat 4B' })

  test('the group’s name opens the others, at the same tab', async ({
    page,
    api,
  }) => {
    const lisbon = '/groups/lisbon'
    api.set({
      [`GET ${lisbon}`]: { ...group, id: 'lisbon', name: 'Lisbon trip' },
      [`GET ${lisbon}/members`]: group.activeMembers,
      [`GET ${lisbon}/join-requests`]: [],
      [`GET ${lisbon}/invites`]: { links: [] },
      [`GET ${lisbon}/settlements`]: pageOf([]),
      [`GET ${lisbon}/balances`]: {
        currency: 'EUR',
        totalOwed: 0,
        totalOwing: 0,
        raw: [],
        simplified: [],
        onHold: [],
      },
      [`GET ${lisbon}/expenses`]: pageOf([]),
      [`GET ${lisbon}/expenses/categories`]: [],
      [`GET ${lisbon}/recurring-expenses`]: pageOf([]),
    })
    await open(page, `${g}/people`)
    await expect(groupsButton(page)).toHaveCount(0)
    await expect(left(page)).toHaveCount(0)
    await expect(sideButton(page)).toHaveCount(0)
    await name(page).click()
    const row = sheet(page).getByRole('link', { name: /^Flat 4B/ })
    await expect(row).toHaveAttribute('aria-current', 'page')
    await sheet(page)
      .getByRole('link', { name: /^Lisbon trip/ })
      .click()
    await expect(page).toHaveURL(`${lisbon}/people`)
    await expect(sheet(page)).toHaveCount(0)
    await page.goBack()
    await expect(page).toHaveURL(`${g}/people`)
    await expect(sheet(page)).toHaveCount(0)

    await page.goto(`${g}/settings`)
    await name(page).click()
    await sheet(page)
      .getByRole('link', { name: /^Lisbon trip/ })
      .click()
    await expect(page).toHaveURL(lisbon)
  })

  test('the list closes with Escape, a tap beside it, and Back', async ({
    page,
  }) => {
    await open(page)
    for (const close of [
      () => page.keyboard.press('Escape'),
      () => page.touchscreen.tap(200, 60),
      () => page.goBack(),
      // The open group itself leads nowhere.
      () =>
        sheet(page)
          .getByRole('link', { name: /^Flat 4B/ })
          .click(),
    ]) {
      await name(page).click()
      await expect(sheet(page)).toBeVisible()
      await close()
      await expect(sheet(page)).toHaveCount(0)
      await expect(page).toHaveURL(g)
      await expect(name(page)).toBeFocused()
    }
  })

  test('has no arrow with only one group', async ({ page, api }) => {
    api.set({ 'GET /groups': pageOf(groups.slice(0, 1)) })
    await open(page)
    await page.waitForLoadState('networkidle')
    await expect(name(page)).toHaveCount(0)
  })
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`is accessible, ${colorScheme}`, async ({ page, api }) => {
    api.set({
      'GET /account': { ...account, seen: ['tour'] },
      'GET /groups': pageOf(many(50), 0, 100),
    })
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.setViewportSize(wide)
    await open(page, `${g}/people`, { isRightOpen: true })
    const check = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(violations).toEqual([])
    }
    await expect(right(page).getByText('Kofi added Electricity')).toBeVisible()
    await check()
    await right(page).getByRole('button', { name: 'Activity' }).click()
    await check()
    await page.getByRole('menuitemradio', { name: 'Balances' }).click()
    await expect(right(page).getByText('Kofi owes you')).toBeVisible()
    await check()
    await left(page).getByRole('button', { name: 'Collapse' }).click()
    await check()
    await page.setViewportSize(narrow)
    await page.getByRole('button', { name: 'Expand' }).click()
    await check()
    await page.keyboard.press('Escape')
    await page.setViewportSize(phone)
    await page.getByRole('button', { name: 'Flat 4B' }).click()
    await check()
  })
