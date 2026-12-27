import { describe, expect, it } from 'vitest'

import { esi } from '@/test/data'
import { readFilters, writeFilters } from './filters'

const read = (address: string) => readFilters(new URLSearchParams(address))

describe('filters in the address', () => {
  it('are read back as they were written', () => {
    const filters = {
      query: 'rent',
      payer: esi.userId,
      category: 'Food & drink',
      when: 'dates',
      from: '2026-12-01',
      to: '2026-12-26',
      deleted: true,
      sort: 'largest',
    } as const
    expect(readFilters(writeFilters(filters))).toEqual(filters)
  })

  it('stay out of the address when they are not used', () => {
    expect(writeFilters(read('')).toString()).toBe('')
  })

  it.each([
    'payer=kofi',
    'category=+',
    'from=yesterday',
    'to=2026-02-30',
    'from=0202-12-01',
    'deleted=perhaps',
    'sort=__proto__',
    // An order there used to be.
    'sort=name',
    'when=never',
    'q=+',
    'unknown=1',
  ])('ignore %s', (address) => {
    expect(read(address)).toEqual(read(''))
  })
})
