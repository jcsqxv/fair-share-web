import { expect, it } from 'vitest'

import { apiError } from '@/test/errors'
import { formErrors } from './formErrors'

const names = ['name', 'payers[0].amount'] as const

it('puts each message on the field it names, and keeps the rest', () => {
  const error = apiError(400, 'VALIDATION_ERROR', {
    details: [
      { field: 'name', message: 'must not be blank' },
      { field: 'name', message: 'must be 1 to 80 characters' },
      { field: 'payers[0].amount', message: 'must be positive' },
      { field: 'endDate', message: 'must be in the future' },
      { message: 'Body is unreadable' },
    ],
  })
  expect(formErrors(error, names)).toEqual({
    fields: {
      name: 'must not be blank',
      'payers[0].amount': 'must be positive',
    },
    general: ['endDate: must be in the future', 'Body is unreadable'],
  })
})

it('shows the message of an error that is not about fields', () => {
  const error = apiError(400, 'SETTLEMENT_EXCEEDS_BALANCE', {
    message: 'Too much',
    details: [{ field: 'maximum', message: '5000' }],
  })
  expect(formErrors(error, names)).toEqual({
    fields: {},
    general: ['Too much'],
  })
})

it('explains a network failure, and says nothing without an error', () => {
  expect(formErrors(new TypeError('x'), names).general).toHaveLength(1)
  expect(formErrors(null, names)).toEqual({ fields: {}, general: [] })
})
