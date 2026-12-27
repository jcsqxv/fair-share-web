import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Tips } from './Tips'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const closed = vi.fn()
const open = () =>
  render(
    <div onKeyDown={closed}>
      <button data-tip="Notifications">
        <svg aria-label="Bell" />
      </button>
      <button data-tip="Your account">A</button>
      <button data-tip-cut>A short name</button>
      <Tips />
    </div>,
  )
const move = (to: Element, pointerType = 'mouse') => {
  const event = new Event('pointermove', { bubbles: true })
  fireEvent(to, Object.assign(event, { pointerType }))
}
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const tip = () => document.querySelector('[data-slot=tip]')?.textContent

it('waits a moment with a mouse, and less from one to the next', () => {
  open()
  move(screen.getByLabelText('Bell'))
  pass(449)
  expect(tip()).toBeUndefined()
  pass(1)
  expect(tip()).toBe('Notifications')
  move(screen.getByRole('button', { name: 'A' }))
  expect(tip()).toBeUndefined()
  pass(80)
  expect(tip()).toBe('Your account')
  move(document.body)
  expect(tip()).toBeUndefined()
})

it('never shows by touch', () => {
  open()
  move(screen.getByLabelText('Bell'), 'touch')
  pass(5000)
  expect(tip()).toBeUndefined()
})

it('shows at once with the keyboard, and closes with Escape first', () => {
  open()
  const button = screen.getByRole('button', { name: 'A' })
  act(() => button.focus())
  expect(tip()).toBe('Your account')
  fireEvent.keyDown(button, { key: 'Escape' })
  expect(tip()).toBeUndefined()
  expect(closed).not.toHaveBeenCalled()
  fireEvent.keyDown(button, { key: 'Escape' })
  expect(closed).toHaveBeenCalledTimes(1)
})

it('says a name in full only when it is cut short', () => {
  open()
  const name = screen.getByRole('button', { name: 'A short name' })
  move(name)
  pass(500)
  expect(tip()).toBeUndefined()
  Object.defineProperty(name, 'scrollWidth', { value: 300 })
  move(document.body)
  move(name)
  pass(500)
  expect(tip()).toBe('A short name')
})
