import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { apiError, errors } from '@/test/errors'
import { MessageProvider } from './MessageProvider'
import { useTell, type Telling } from './messages'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function Page({ telling }: { telling: Telling }) {
  const tell = useTell()
  return <button onClick={() => tell('Kofi won’t join', telling)}>Tell</button>
}
function App({ telling }: { telling: Telling }) {
  const page = useRef<HTMLElement>(null)
  return (
    <MemoryRouter>
      <MessageProvider page={page}>
        {(message) => (
          <main ref={page} tabIndex={-1}>
            {message}
            <Page telling={telling} />
          </main>
        )}
      </MessageProvider>
    </MemoryRouter>
  )
}
const tell = () => fireEvent.click(screen.getByRole('button', { name: 'Tell' }))
const undo = () => screen.getByRole('button', { name: 'Undo' })
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const text = () => screen.getByRole('status').textContent

it('sends after six seconds, when it’s no longer offered to undo it', () => {
  const send = vi.fn()
  render(<App telling={{ send, undo: () => undefined }} />)
  tell()
  pass(5900)
  expect(undo()).toBeVisible()
  expect(send).not.toHaveBeenCalled()
  pass(100)
  expect(text()).toBe('')
  expect(send).toHaveBeenCalledTimes(1)
})

it('sends what waited when the next message takes its place', () => {
  const send = vi.fn()
  render(<App telling={{ send, undo: () => undefined }} />)
  tell()
  tell()
  expect(send).toHaveBeenCalledTimes(1)
})

it('never sends what was taken back, and says that it was', async () => {
  const send = vi.fn()
  const back = vi.fn()
  render(<App telling={{ send, undo: back }} />)
  tell()
  await act(async () => fireEvent.click(undo()))
  pass(10_000)
  expect(back).toHaveBeenCalledTimes(1)
  expect(send).not.toHaveBeenCalled()
  expect(text()).toBe('Undone')
})

it('stays while someone is on Undo', () => {
  render(<App telling={{ undo: () => undefined }} />)
  tell()
  act(() => undo().focus())
  pass(20_000)
  expect(undo()).toBeVisible()
  act(() => undo().blur())
  pass(6000)
  expect(text()).toBe('')
})

it('leaves the focus on the page when it goes', () => {
  render(<App telling={{ takesFocus: true }} />)
  tell()
  expect(screen.getByRole('status')).toHaveFocus()
  pass(6000)
  expect(screen.getByRole('main')).toHaveFocus()
})

it('gives the reference of what failed, without closing to copy it', async () => {
  const error = apiError(errors.serverError)
  render(<App telling={{ isProblem: true, error }} />)
  tell()
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'Copy the reference' })),
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Kofi won’t join')
  expect(screen.getByRole('alert')).toHaveTextContent('7KQ2-MX9D')
})
