import { decimalsOf } from './decimals'
import { areHidden, HIDDEN } from './hidden'

const UNAVAILABLE = 'amount unavailable'

/** The most the API accepts, in minor units. */
export const MAX_AMOUNT = 1_000_000_000_000

/**
 * Minor units as plain text for an amount field, such as "1234.50". Empty for a
 * currency the API didn't list, as a guess could be 1,000 times off.
 */
export function toAmountText(minorUnits: number, currency: string): string {
  const count = decimalsOf(currency)
  if (count === undefined) return ''
  const digits = String(Math.abs(minorUnits)).padStart(count + 1, '0')
  const whole = digits.slice(0, digits.length - count)
  const rest = digits.slice(digits.length - count)
  return (minorUnits < 0 ? '-' : '') + whole + (rest && `.${rest}`)
}

/**
 * Minor units for reading, without the currency, such as "−1,234.50", or
 * asterisks while amounts are hidden. Says so for a currency the API didn't
 * list.
 */
export function formatAmount(minorUnits: number, currency: string): string {
  return areHidden() && decimalsOf(currency) !== undefined
    ? HIDDEN
    : shownAmount(minorUnits, currency)
}

/**
 * The same, but also while amounts are hidden: for what is typed, checked
 * before it is sent, or sent.
 */
export function shownAmount(minorUnits: number, currency: string): string {
  if (decimalsOf(currency) === undefined) return UNAVAILABLE
  return (
    groupDigits(toAmountText(minorUnits, currency))
      // A real minus sign, which is as wide as a plus.
      .replace('-', '−')
  )
}

/**
 * Puts a comma after every three digits of a plain number, such as "1234.5",
 * also while it's being typed. Any other text stays exactly as it is.
 */
export function groupDigits(text: string): string {
  if (!/^\s*-?\d+(\.\d*)?\s*$/.test(text)) return text
  const [whole = '', ...rest] = text.split('.')
  return [whole.replace(/\B(?=(\d{3})+(?!\d))/g, ','), ...rest].join('.')
}

/** Minor units for reading, such as "GHS 1,234.50", kept on one line. */
export function formatMoney(minorUnits: number, currency: string): string {
  return `${currency}\u00A0${formatAmount(minorUnits, currency)}`
}

/** The same, but also while amounts are hidden, as `shownAmount`. */
export function shownMoney(minorUnits: number, currency: string): string {
  return `${currency}\u00A0${shownAmount(minorUnits, currency)}`
}

/**
 * A balance for a block of colour, without the currency. Drops ".00", unless
 * one of the balances `beside` it, in the same currency, needs its decimals.
 */
export function formatBalance(
  minorUnits: number,
  currency: string,
  beside: readonly number[] = [],
): string {
  return areHidden() && decimalsOf(currency) !== undefined
    ? HIDDEN
    : shownBalance(minorUnits, currency, beside)
}

/** The same, but also while amounts are hidden, as to size a block. */
export function shownBalance(
  minorUnits: number,
  currency: string,
  beside: readonly number[] = [],
): string {
  const text = shownAmount(minorUnits, currency)
  const count = decimalsOf(currency)
  if (count === undefined) return text
  const unit = 10 ** count
  return [minorUnits, ...beside].every((amount) => amount % unit === 0)
    ? text.replace(/\.0+$/, '')
    : text
}

/** Whether a typed number is over the most the API accepts. */
export function isTooLarge(text: string, currency: string): boolean {
  const number = Number(text.replace(/[,\s]/g, ''))
  return number * 10 ** (decimalsOf(currency) ?? 0) > MAX_AMOUNT
}

type ParsedAmount =
  | { minorUnits: number; error?: undefined }
  | { minorUnits?: undefined; error: string }

/** Reads a typed amount into minor units, or says what is wrong with it. */
export function parseAmount(text: string, currency: string): ParsedAmount {
  const typed = text.trim()
  const count = decimalsOf(currency)
  if (count === undefined) {
    return { error: `Amounts in ${currency} can’t be entered right now` }
  }
  if (!typed) return { error: 'Enter an amount' }
  if (/^[-−]/.test(typed)) return { error: 'Enter an amount above 0' }

  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/.exec(typed)
  // With three decimals, "1,234" could be a thousand or a bit over one.
  const unclear = count === 3 && /^\d+,\d{3}$/.test(typed)
  if (!match || unclear) {
    return {
      error: typed.includes(',')
        ? 'Leave out commas, and use a point for decimals'
        : `Enter a number, such as ${toAmountText(12 * 10 ** count, currency)}`,
    }
  }

  const [, whole = '', rest = ''] = match
  if (rest.length > count) {
    return {
      error:
        count === 0
          ? `${currency} has no decimals`
          : `${currency} has at most ${count} decimals`,
    }
  }

  // Joined as text, because 1.1 * 100 isn't exactly 110.
  const minorUnits = Number(whole.replaceAll(',', '') + rest.padEnd(count, '0'))
  if (minorUnits === 0) return { error: 'Enter an amount above 0' }
  if (minorUnits > MAX_AMOUNT) {
    return { error: `Enter at most ${shownMoney(MAX_AMOUNT, currency)}` }
  }
  return { minorUnits }
}
