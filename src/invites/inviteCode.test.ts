import { expect, it } from 'vitest'

import { inviteCode } from './inviteCode'

const { host } = window.location

it.each([
  `https://${host}/join/aB3_x-9`,
  `http://${host}/join/aB3_x-9`,
  `  ${host}/join/aB3_x-9/ `,
  `https://${host}/join/aB3_x-9?from=chat`,
])('finds the code in %j', (link) => {
  expect(inviteCode(link)).toBe('aB3_x-9')
})

it.each([
  '',
  'fairshare',
  'aB3_x-9',
  `https://${host}/groups/1`,
  `https://${host}/join/`,
  'https://evil.test/join/aB3_x-9',
  `https://${host}@evil.test/join/aB3_x-9`,
  'not a link at all',
])('finds none in %j', (text) => {
  expect(inviteCode(text)).toBeUndefined()
})
