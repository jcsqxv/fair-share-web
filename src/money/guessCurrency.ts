// Where the currencies people are likely to have are used: the region of a
// browser language, then the time zones. A place that's missing here keeps the
// account's currency.
const places: Record<string, [regions: string, zones: string]> = {
  AED: ['AE', 'Asia/Dubai'],
  AUD: [
    'AU',
    'Australia/Adelaide Australia/Brisbane Australia/Melbourne Australia/Perth Australia/Sydney',
  ],
  BRL: ['BR', 'America/Sao_Paulo'],
  CAD: [
    'CA',
    'America/Edmonton America/Halifax America/Toronto America/Vancouver America/Winnipeg',
  ],
  CHF: ['CH', 'Europe/Zurich'],
  CNY: ['CN', 'Asia/Shanghai'],
  DKK: ['DK', 'Europe/Copenhagen'],
  EUR: [
    'AT BE DE ES FI FR GR IE IT NL PT',
    'Europe/Amsterdam Europe/Athens Europe/Berlin Europe/Brussels Europe/Dublin Europe/Helsinki Europe/Lisbon Europe/Madrid Europe/Paris Europe/Rome Europe/Vienna',
  ],
  GBP: ['GB', 'Europe/London'],
  GHS: ['GH', 'Africa/Accra'],
  INR: ['IN', 'Asia/Calcutta Asia/Kolkata'],
  JPY: ['JP', 'Asia/Tokyo'],
  KES: ['KE', 'Africa/Nairobi'],
  NGN: ['NG', 'Africa/Lagos'],
  NOK: ['NO', 'Europe/Oslo'],
  NZD: ['NZ', 'Pacific/Auckland'],
  PLN: ['PL', 'Europe/Warsaw'],
  SEK: ['SE', 'Europe/Stockholm'],
  TZS: ['TZ', 'Africa/Dar_es_Salaam'],
  UGX: ['UG', 'Africa/Kampala'],
  USD: [
    'US',
    'America/Anchorage America/Chicago America/Denver America/Los_Angeles America/New_York America/Phoenix Pacific/Honolulu',
  ],
  XAF: ['CM', 'Africa/Douala'],
  XOF: ['CI SN', 'Africa/Abidjan Africa/Dakar'],
  ZAR: ['ZA', 'Africa/Johannesburg'],
}

const currencyAt = (kind: 0 | 1, place: string) =>
  Object.keys(places).find((currency) =>
    places[currency]?.[kind].split(' ').includes(place),
  )

/**
 * The currency of where the browser seems to be, going by its settings. The
 * time zone wins, as many people keep their browser in American English.
 */
export function guessCurrency(
  languages: readonly string[] = navigator.languages,
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string | undefined {
  const region = languages
    .map((language) => new Intl.Locale(language).region)
    .find(Boolean)
  return currencyAt(1, timeZone) ?? (region && currencyAt(0, region))
}
