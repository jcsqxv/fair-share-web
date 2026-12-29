import { afterEach, expect, it, vi } from 'vitest'

import {
  forgetAccountDeleted,
  isAccountDeleted,
  rememberAccountDeleted,
} from './accountDeleted'

afterEach(() => vi.unstubAllGlobals())

const refuse = () => {
  throw new DOMException('Not allowed', 'SecurityError')
}

it.each(['keeps things', 'keeps nothing'])(
  'remembers and forgets when the browser %s',
  (what) => {
    if (what === 'keeps nothing')
      vi.stubGlobal('localStorage', {
        getItem: refuse,
        setItem: refuse,
        removeItem: refuse,
        clear: refuse,
      })
    else localStorage.setItem('other', 'yes')
    expect(isAccountDeleted()).toBe(false)
    rememberAccountDeleted()
    expect(isAccountDeleted()).toBe(true)
    if (what === 'keeps things')
      expect(Object.keys(localStorage)).toEqual(['accountDeleted'])
    forgetAccountDeleted()
    expect(isAccountDeleted()).toBe(false)
  },
)
