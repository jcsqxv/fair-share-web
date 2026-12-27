// Currencies that don't have two decimals, as Java's Currency class lists them,
// because the API counts minor units with it. Browsers can't be asked: Intl
// gives none to HUF, IDR and a dozen others that the API counts in hundredths.
const decimals: Record<string, number> = {
  ...every(
    0,
    'BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF',
  ),
  ...every(3, 'BHD IQD JOD KWD LYD OMR TND'),
}

function every(count: number, codes: string): Record<string, number> {
  return Object.fromEntries(codes.split(' ').map((code) => [code, count]))
}

const decimalsOf = (currency: string) => decimals[currency] ?? 2

/** The most the API accepts, in minor units. */
const MAX_AMOUNT = 1_000_000_000_000

/** Minor units as plain text for an amount field, such as "1234.50". */
export function toAmountText(minorUnits: number, currency: string): string {
  const count = decimalsOf(currency)
  const digits = String(Math.abs(minorUnits)).padStart(count + 1, '0')
  const whole = digits.slice(0, digits.length - count)
  const rest = digits.slice(digits.length - count)
  return (minorUnits < 0 ? '-' : '') + whole + (rest && `.${rest}`)
}

/** Minor units for reading, without the currency, such as "−1,234.50". */
export function formatAmount(minorUnits: number, currency: string): string {
  const [whole = '', rest] = toAmountText(minorUnits, currency).split('.')
  const grouped = whole
    .replace(/\B(?=(\d{3})+$)/g, ',')
    // A real minus sign, which is as wide as a plus.
    .replace('-', '−')
  return rest ? `${grouped}.${rest}` : grouped
}

/** Minor units for reading, such as "GHS 1,234.50", kept on one line. */
export function formatMoney(minorUnits: number, currency: string): string {
  return `${currency}\u00A0${formatAmount(minorUnits, currency)}`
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
  const unit = 10 ** decimalsOf(currency)
  const text = formatAmount(minorUnits, currency)
  return [minorUnits, ...beside].every((amount) => amount % unit === 0)
    ? text.replace(/\.0+$/, '')
    : text
}

type ParsedAmount =
  | { minorUnits: number; error?: undefined }
  | { minorUnits?: undefined; error: string }

/** Reads a typed amount into minor units, or says what is wrong with it. */
export function parseAmount(text: string, currency: string): ParsedAmount {
  const typed = text.trim()
  const count = decimalsOf(currency)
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
    return { error: `Enter at most ${formatMoney(MAX_AMOUNT, currency)}` }
  }
  return { minorUnits }
}
