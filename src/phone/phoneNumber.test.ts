import { expect, it } from 'vitest'

import { countries } from './countries'
import { formatPhone, guessRegion, readAbroad, readPhone } from './phoneNumber'

it('has every country once, each code with one country for the rest', () => {
  const regions = countries.map(({ region }) => region)
  expect(new Set(regions).size).toBe(regions.length)
  expect(countries.length).toBeGreaterThan(230)
  for (const { region, name, code, trunk, currency } of countries) {
    expect(name, region).not.toBe(region)
    expect(code, region).toMatch(/^[1-9]\d{0,2}$/)
    expect(trunk, region).toMatch(/^(0|06)?$/)
    expect(currency, region).toMatch(/^[A-Z]{3}$/)
  }
  const codes = [...new Set(countries.map(({ code }) => code))]
  for (const code of codes) {
    const usual = countries.filter(
      (one) => one.code === code && one.starts.length === 0,
    )
    expect(usual.length, code).toBe(1)
    // Or it couldn't be told where a code ends.
    expect(codes.filter((one) => one.startsWith(code))).toEqual([code])
  }
})

it.each([
  // The 0 goes.
  ['GH', '024 555 0134', '+233245550134'],
  ['GH', '24 555 0134', '+233245550134'],
  ['GB', '020 7946 0018', '+442079460018'],
  ['DE', '(030) 5550-1234', '+493055501234'],
  ['FR', '06.12.34.56.78', '+33612345678'],
  ['NG', '0802 555 0134', '+2348025550134'],
  ['HU', '06 20 555 0134', '+36205550134'],
  // It's part of the number.
  ['IT', '06 5550 1234', '+390655501234'],
  ['SM', '0549 555012', '+3780549555012'],
  ['CI', '07 07 55 50 12', '+2250707555012'],
  ['CG', '06 555 0123', '+242065550123'],
  // There is none.
  ['US', '(202) 555-0143', '+12025550143'],
  ['ES', '612 34 56 78', '+34612345678'],
  ['DK', '32 12 34 56', '+4532123456'],
  // The number says where it's from.
  ['GH', '+39 06 5550 1234', '+390655501234'],
  ['', '0044 20 7946 0018', '+442079460018'],
  ['GH', '+44 (0)20 7946 0018', '+442079460018'],
  ['GH', '  ', ''],
])('reads %s %s as %s', (region, rest, number) => {
  expect(readPhone({ region, rest })).toEqual({ number })
})

it.each([
  ['GH', '24', 'That number is too short'],
  ['GH', '24 555 0134 555 0134', 'That number is too long'],
  ['GH', 'call me', 'Use only digits, spaces and hyphens'],
  ['GH', '24 555 0134 ext 5', 'Use only digits, spaces and hyphens'],
  ['GH', '24 555 +134', 'Use only digits, spaces and hyphens'],
  ['', '24 555 0134', 'Choose the country code'],
  ['GH', '+999 555 0134', 'No country has that code. Check the number.'],
])('refuses %s %s', (region, rest, problem) => {
  expect(readPhone({ region, rest })).toEqual({ problem })
})

it.each([
  ['+233 24 555 0134', 'GH', '24 555 0134'],
  ['+2330245550134', 'GH', '24 555 0134'],
  ['00233245550134', 'GH', '24 555 0134'],
  ['+1 202 555 0143', 'US', '202 555 0143'],
  ['+1 416 555 0143', 'CA', '416 555 0143'],
  ['+1 868 555 0143', 'TT', '868 555 0143'],
  ['+7 912 555 01 43', 'RU', '912 555 0143'],
  ['+7 701 555 01 43', 'KZ', '701 555 0143'],
  ['+44 7700 900123', 'GB', '770 090 0123'],
  ['+44 1534 555012', 'JE', '153 455 5012'],
  ['+4532123456', 'DK', '3212 3456'],
])('takes %s apart', (text, region, rest) => {
  expect(readAbroad(text)).toEqual({ region, rest })
})

it.each(['024 555 0134', '+999 1234567', '+', ''])(
  'finds no country in “%s”',
  (text) => {
    expect(readAbroad(text)).toBeUndefined()
  },
)

it.each([
  ['+233245550134', '+233 24 555 0134'],
  ['+390655501234', '+39 065 550 1234'],
  ['+12025550143', '+1 202 555 0143'],
])('writes %s as %s', (number, text) => {
  expect(formatPhone(number)).toBe(text)
})

it.each([
  // The only one with it, whatever the browser says.
  ['GHS', ['en-US'], 'GH'],
  ['NGN', [], 'NG'],
  // Several have it.
  ['EUR', ['en', 'de-AT'], 'AT'],
  ['USD', ['en-GH'], 'GH'],
  ['XOF', ['fr-SN'], 'SN'],
  ['EUR', ['de'], ''],
  ['EUR', ['es-419'], ''],
])('starts someone with %s and %j with “%s”', (currency, languages, region) => {
  expect(guessRegion(currency, languages)).toBe(region)
})
