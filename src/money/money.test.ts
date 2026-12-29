import { beforeEach, describe, expect, it } from 'vitest'

import { currencies } from '@/test/data'
import { rememberDecimals } from './decimals'
import {
  formatAmount,
  formatBalance,
  formatMoney,
  groupDigits,
  parseAmount,
  toAmountText,
} from './money'

const MAX = 1_000_000_000_000

// The browser gives all of these no decimals.
const hundredths =
  'AFN ALL COP HUF IDR IRR KPW LAK LBP MGA MMK SOS SYP YER'.split(' ')

beforeEach(() =>
  rememberDecimals([
    ...currencies,
    ...hundredths.map((code) => ({ code, decimals: 2 })),
  ]),
)

describe('a currency the API doesn’t list', () => {
  it('has no amount to show, rather than a guess', () => {
    expect(formatMoney(5000, 'XYZ')).toBe('XYZ\u00A0amount unavailable')
    expect(formatAmount(5000, 'XYZ')).toBe('amount unavailable')
    expect(formatBalance(5000, 'XYZ')).toBe('amount unavailable')
    expect(toAmountText(5000, 'XYZ')).toBe('')
  })

  it.each(['', '50', '50.00'])('takes no amount, such as %j', (text) => {
    expect(parseAmount(text, 'XYZ')).toEqual({
      error: 'Amounts in XYZ can’t be entered right now',
    })
  })
})

describe('formatting', () => {
  it.each([
    [30000, 'GHS', 'GHS 300.00'],
    [123450, 'GHS', 'GHS 1,234.50'],
    [5, 'GHS', 'GHS 0.05'],
    [0, 'GHS', 'GHS 0.00'],
    [-5000, 'GHS', 'GHS −50.00'],
    [1500, 'JPY', 'JPY 1,500'],
    [0, 'JPY', 'JPY 0'],
    [1234567, 'KWD', 'KWD 1,234.567'],
    [MAX, 'GHS', 'GHS 10,000,000,000.00'],
    [MAX, 'JPY', 'JPY 1,000,000,000,000'],
  ])('shows %i of %s as %s', (minorUnits, currency, text) => {
    expect(formatMoney(minorUnits, currency)).toBe(text.replace(' ', '\u00A0'))
  })

  it('can leave the currency out', () => {
    expect(formatAmount(-123450, 'GHS')).toBe('−1,234.50')
  })

  it.each(hundredths)('counts %s in hundredths, like the API', (currency) => {
    expect(formatAmount(12345, currency)).toBe('123.45')
  })

  it('counts IQD in thousandths, like the API', () => {
    expect(formatAmount(12345, 'IQD')).toBe('12.345')
  })
})

describe('grouping', () => {
  it.each([
    ['', ''],
    ['1', '1'],
    ['123', '123'],
    ['1234', '1,234'],
    ['123456', '123,456'],
    ['1234567', '1,234,567'],
    ['1234.', '1,234.'],
    ['1234567.891', '1,234,567.891'],
    ['0.12345', '0.12345'],
    [' 1234 ', ' 1,234 '],
    ['-1234', '-1,234'],
  ])('shows %j as %j', (text, shown) => {
    expect(groupDigits(text)).toBe(shown)
  })

  it.each(['1234,5', '12,50', '1,234.50', '1,2345', '1.234.567', '1234a', '.'])(
    'leaves %j as it is',
    (text) => {
      expect(groupDigits(text)).toBe(text)
    },
  )
})

describe('balances in colour blocks', () => {
  it.each([
    [14000, 'GHS', '140'],
    [6240, 'EUR', '62.40'],
    [123456700, 'GHS', '1,234,567'],
    [100, 'GHS', '1'],
    [5, 'GHS', '0.05'],
    // Never rounded, however close.
    [13999, 'GHS', '139.99'],
    [1500, 'JPY', '1,500'],
    [5000, 'KWD', '5'],
    [5010, 'KWD', '5.010'],
    [MAX, 'GHS', '10,000,000,000'],
  ])('shows %i of %s as %s', (minorUnits, currency, text) => {
    expect(formatBalance(minorUnits, currency)).toBe(text)
  })

  it('shows decimals on every block when one beside it needs them', () => {
    const beside = [14000, -6240]
    expect(formatBalance(14000, 'GHS', beside)).toBe('140.00')
    expect(formatBalance(6240, 'GHS', beside)).toBe('62.40')
    expect(formatBalance(14000, 'GHS', [14000, -6200])).toBe('140')
  })
})

describe('parsing', () => {
  it.each([
    ['300', 'GHS', 30000],
    ['300.5', 'GHS', 30050],
    [' 1,234.50 ', 'GHS', 123450],
    ['1,234', 'GHS', 123400],
    ['0.01', 'GHS', 1],
    // Each of these goes wrong when multiplied by 100.
    ['1.10', 'GHS', 110],
    ['8.29', 'GHS', 829],
    ['1.15', 'GHS', 115],
    ['1500', 'JPY', 1500],
    ['1.234', 'KWD', 1234],
    ['1,234.000', 'KWD', 1234000],
    ['10000000000', 'GHS', MAX],
  ])('reads %j of %s as %i', (text, currency, minorUnits) => {
    expect(parseAmount(text, currency)).toEqual({ minorUnits })
  })

  it.each([
    ['', 'GHS', 'Enter an amount'],
    ['0', 'GHS', 'Enter an amount above 0'],
    ['0.00', 'GHS', 'Enter an amount above 0'],
    ['-5', 'GHS', 'Enter an amount above 0'],
    ['12,50', 'GHS', 'Leave out commas, and use a point for decimals'],
    ['1.234,50', 'GHS', 'Leave out commas, and use a point for decimals'],
    ['1,234', 'KWD', 'Leave out commas, and use a point for decimals'],
    ['12.505', 'GHS', 'GHS has at most 2 decimals'],
    ['12.5', 'JPY', 'JPY has no decimals'],
    ['twelve', 'GHS', 'Enter a number, such as 12.00'],
    ['1e5', 'GHS', 'Enter a number, such as 12.00'],
    ['10000000000.01', 'GHS', 'Enter at most GHS\u00A010,000,000,000.00'],
    ['9'.repeat(400), 'JPY', 'Enter at most JPY\u00A01,000,000,000,000'],
  ])('refuses %j of %s', (text, currency, error) => {
    expect(parseAmount(text, currency)).toEqual({ error })
  })

  it.each(['GHS', 'JPY', 'KWD', 'HUF'])(
    'gets %s back from its text',
    (code) => {
      for (const minorUnits of [
        1,
        9,
        10,
        99,
        100,
        1001,
        123456,
        MAX - 1,
        MAX,
      ]) {
        const text = toAmountText(minorUnits, code)
        expect(parseAmount(text, code)).toEqual({ minorUnits })
      }
    },
  )
})
