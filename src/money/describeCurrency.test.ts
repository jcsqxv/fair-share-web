import { expect, it } from 'vitest'

import { currencyInWords, describeCurrency } from './describeCurrency'

it.each([
  ['GHS', { name: 'Ghanaian cedi', symbol: 'GH₵' }],
  ['EUR', { name: 'Euro', symbol: '€' }],
  // Its symbol is its code, which would only say it twice.
  ['KWD', { name: 'Kuwaiti dinar', symbol: undefined }],
])('describes %s', (code, expected) => {
  expect(describeCurrency(code)).toEqual(expected)
})

it.each([
  ['GHS', 'Ghanaian cedi, GHS (GH₵)'],
  ['KWD', 'Kuwaiti dinar, KWD'],
])('puts %s in words', (code, expected) => {
  expect(currencyInWords(code)).toBe(expected)
})
