import { useState, type SubmitEvent } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { currencies } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { CurrencySelect } from './CurrencySelect'

const url = '/api/v1/currencies/supported'

beforeEach(() => queryClient.clear())

function open() {
  const onSubmit = vi.fn<(event: SubmitEvent) => void>()
  function Form() {
    const [value, setValue] = useState('GHS')
    return (
      <form onSubmit={onSubmit}>
        <CurrencySelect value={value} onValueChange={setValue} />
      </form>
    )
  }
  render(
    <QueryClientProvider client={queryClient}>
      <Form />
    </QueryClientProvider>,
  )
  return onSubmit
}

it('keeps the current currency while the list loads, then offers them all', async () => {
  mockGet(url, currencies)
  open()
  const select = screen.getByRole('combobox', { name: 'Currency' })
  expect(select).toHaveValue('GHS')

  await screen.findByRole('option', { name: 'JPY, Japanese Yen' })
  expect(screen.getAllByRole('option')).toHaveLength(currencies.length)
  expect(select).toHaveValue('GHS')

  await userEvent.selectOptions(select, 'JPY')
  expect(select).toHaveValue('JPY')
})

it('still works when the list fails, and can load it again', async () => {
  mockGetError(url, errors.rateLimited)
  const onSubmit = open()
  const retry = await screen.findByRole('button', { name: 'Try again' })
  expect(screen.getByRole('combobox')).toHaveValue('GHS')

  mockGet(url, currencies)
  await userEvent.click(retry)
  expect(
    await screen.findByRole('option', { name: 'JPY, Japanese Yen' }),
  ).toBeInTheDocument()
  expect(onSubmit).not.toHaveBeenCalled()
})
