import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { StatusTag } from './status-tag'

it.each([
  ['PENDING', 'Pending'],
  ['CONFIRMED', 'Confirmed'],
  ['DISPUTED', 'Disputed'],
  ['CANCELLED', 'Cancelled'],
  ['ACTIVE', 'Active'],
  ['PAUSED', 'Paused'],
  ['ENDED', 'Ended'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
] as const)('says %s in words', (status, label) => {
  render(<StatusTag status={status} />)
  expect(screen.getByText(label)).toBeInTheDocument()
})
