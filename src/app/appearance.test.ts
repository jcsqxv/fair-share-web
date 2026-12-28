import { afterEach, expect, it, vi } from 'vitest'

import page from '../../index.html?raw'
import { chooseAppearance } from './appearance'

const root = document.documentElement

/** What index.html does before anything shows. */
function openPage() {
  const script = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1]
  if (!script) throw new Error('No script in index.html')
  root.style.colorScheme = ''
  // oxlint-disable-next-line no-implied-eval -- It is our own page.
  new Function(script)()
}

afterEach(() => {
  vi.restoreAllMocks()
  chooseAppearance('device')
})

it('changes at once, and is there before the next first paint', () => {
  chooseAppearance('dark')
  expect(root.style.colorScheme).toBe('dark')
  openPage()
  expect(root.style.colorScheme).toBe('dark')
  // The script runs before the page's own styles.
  expect(page.indexOf('<script>')).toBeLessThan(page.indexOf('<style>'))
})

it('leaves it to the device', () => {
  chooseAppearance('light')
  chooseAppearance('device')
  expect(root.style.colorScheme).toBe('')
  openPage()
  expect(root.style.colorScheme).toBe('')
})

it('ignores a value it doesn’t know', () => {
  localStorage.setItem('appearance', 'red')
  openPage()
  expect(root.style.colorScheme).toBe('')
})

it('works without storage, until the page closes', () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('refused')
  })
  chooseAppearance('dark')
  expect(root.style.colorScheme).toBe('dark')
  openPage()
  expect(root.style.colorScheme).toBe('')
})

it('follows a choice made in another tab', () => {
  localStorage.setItem('appearance', 'dark')
  window.dispatchEvent(new StorageEvent('storage', { key: 'appearance' }))
  expect(root.style.colorScheme).toBe('dark')
})

it('colours the browser’s bar by the choice, not only by the device', () => {
  document.head.innerHTML = /<meta\s+name="theme-color"[\s\S]*\/>/.exec(
    page,
  )![0]
  const colours = () =>
    Array.from(
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
      (bar) => bar.content,
    )
  chooseAppearance('dark')
  expect(colours()).toEqual(['#101013', '#101013'])
  chooseAppearance('device')
  expect(colours()).toEqual(['#ffffff', '#101013'])
  localStorage.setItem('appearance', 'light')
  openPage()
  expect(colours()).toEqual(['#ffffff', '#ffffff'])
  document.head.innerHTML = ''
})
