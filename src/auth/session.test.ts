import { describe, expect, it } from 'vitest'

import { returnPath } from './session'

describe('returnPath', () => {
  it('keeps a path inside the app', () => {
    expect(returnPath({ returnTo: '/join/abc?x=1#y' })).toBe('/join/abc?x=1#y')
  })

  it.each([
    undefined,
    null,
    {},
    { returnTo: 1 },
    { returnTo: 'https://evil.test' },
    { returnTo: '//evil.test' },
    { returnTo: '/\\evil.test' },
  ])('falls back to the start page for %j', (state) => {
    expect(returnPath(state)).toBe('/')
  })
})
