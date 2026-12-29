import { countries, countryOf, type Country } from './countries'

/** The fewest and most digits the API takes, with the country code. */
const FEWEST = 7
const MOST = 15

/** The parts of a number as the form has them. */
export type PhoneParts = {
  /** The country's two letters, or empty while there is none. */
  region: string
  /** The rest of the number, as it was typed. */
  rest: string
}

const digitsOf = (text: string) => text.replace(/\D/g, '')

/** Without what is only dialled inside the country. */
const withoutTrunk = (digits: string, { trunk }: Country) =>
  trunk && digits.startsWith(trunk) ? digits.slice(trunk.length) : digits

/** The country of a number that starts with its code. No code starts another. */
function findCountry(digits: string): Country | undefined {
  const sharing = countries.filter(({ code }) => digits.startsWith(code))
  return (
    sharing.find(({ code, starts }) =>
      starts.some((start) => digits.startsWith(code + start)),
    ) ?? sharing.find(({ starts }) => starts.length === 0)
  )
}

/** Digits in groups, such as "24 555 0134". */
function inGroups(digits: string): string {
  if (digits.length < 6) return digits
  if (digits.length === 8) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  const head = digits.slice(0, -7)
  return [head, digits.slice(-7, -4), digits.slice(-4)]
    .filter(Boolean)
    .join(' ')
}

const startsAbroad = /^\s*(\+|00)/

/**
 * Takes apart a number with a country code, written "+233…" or "00233…".
 * Undefined for any other, and for a code no country has.
 */
export function readAbroad(text: string): PhoneParts | undefined {
  if (!startsAbroad.test(text)) return undefined
  const digits = digitsOf(text.replace(startsAbroad, ''))
  const country = findCountry(digits)
  if (!country) return undefined
  const rest = withoutTrunk(digits.slice(country.code.length), country)
  return { region: country.region, rest: inGroups(rest) }
}

/** A number from the API, such as "+233 24 555 0134". */
export function formatPhone(number: string): string {
  const parts = readAbroad(number)
  const country = parts && countryOf(parts.region)
  return country ? `+${country.code} ${parts.rest}` : number
}

type Read =
  /** Empty when nothing was typed. */
  | { number: string; problem?: undefined }
  | { number?: undefined; problem: string }

/** The number as the API wants it, or what is wrong with it. */
export function readPhone(typed: PhoneParts): Read {
  if (typed.rest.trim() === '') return { number: '' }
  const { region, rest } = readAbroad(typed.rest) ?? typed
  if (startsAbroad.test(rest)) {
    return { problem: 'No country has that code. Check the number.' }
  }
  if (!/^[\d\s().\-/]+$/.test(rest)) {
    return { problem: 'Use only digits, spaces and hyphens' }
  }
  const country = countryOf(region)
  if (!country) return { problem: 'Choose the country code' }
  const digits = country.code + withoutTrunk(digitsOf(rest), country)
  if (digits.length < FEWEST) return { problem: 'That number is too short' }
  if (digits.length > MOST) return { problem: 'That number is too long' }
  return { number: `+${digits}` }
}

/**
 * Where someone without a number probably has theirs: the only country with
 * their currency, or else the browser's region. Empty when neither says.
 */
export function guessRegion(
  currency: string,
  languages: readonly string[] = navigator.languages,
): string {
  const [first, ...others] = countries.filter(
    (one) => one.currency === currency,
  )
  if (first && others.length === 0) return first.region
  const region = languages
    .map((language) => new Intl.Locale(language).region)
    .find(Boolean)
  return region && countryOf(region) ? region : ''
}
