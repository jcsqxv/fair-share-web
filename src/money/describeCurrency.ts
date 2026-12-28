type CurrencyWords = {
  /** For one of them, such as "Ghanaian cedi". */
  name: string
  /** Missing when it has none of its own. */
  symbol: string | undefined
}

/** A currency in words, to start a sentence with, and its symbol. */
export function describeCurrency(code: string): CurrencyWords {
  const part = (currencyDisplay: 'name' | 'narrowSymbol') =>
    new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
      currencyDisplay,
      // "1.00" would be plural.
      maximumFractionDigits: 0,
    })
      .formatToParts(1)
      .find(({ type }) => type === 'currency')?.value ?? code

  const name = part('name')
  const symbol = part('narrowSymbol')
  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    symbol: symbol === code ? undefined : symbol,
  }
}

/** Such as "Ghanaian cedi, GHS (GH₵)". */
export function currencyInWords(code: string): string {
  const { name, symbol } = describeCurrency(code)
  return `${name}, ${code}${symbol ? ` (${symbol})` : ''}`
}
