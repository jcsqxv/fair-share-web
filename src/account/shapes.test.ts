import { describe, expect, it } from 'vitest'

import { hash, shapeOf, shapes, shapesInGroup } from './shapes'

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const join = (n: number) => ({
  userId: id(n),
  joinedAt: new Date(Date.UTC(2026, 0, 1, 9, n)).toISOString(),
})

const people = (count: number) =>
  Array.from({ length: count }, (_, n) => join(n))

/** Someone else whose usual shape is the same as the first person's. */
function rival(): string {
  let n = 1
  while (shapeOf(id(n)) !== shapeOf(id(0))) n++
  return id(n)
}

describe('the list', () => {
  // Changing it changes the shape of people who already have one.
  it('stays as released', () => {
    expect(shapes.map(({ name, turn }) => `${name} ${turn}`)).toEqual([
      'quarter 0',
      'quarter 90',
      'quarter 180',
      'quarter 270',
      'circle 0',
      'domes 0',
      'domes 90',
      'domes 180',
      'domes 270',
      'arch 0',
      'arch 90',
      'arch 180',
      'arch 270',
      'ring 0',
      'leaf 0',
      'leaf 90',
      'hourglass 0',
      'hourglass 90',
      'stairs 0',
      'stairs 90',
      'stairs 180',
      'stairs 270',
      'triangle 0',
      'triangle 90',
      'triangle 180',
      'triangle 270',
      'dots 0',
      'chevron 0',
      'chevron 90',
      'chevron 180',
      'chevron 270',
      'plus 0',
      'diamond 0',
    ])
    expect(new Set(shapes.map(({ path }) => path)).size).toBe(13)
  })
})

describe('a person’s usual shape', () => {
  // From the reference list of FNV-1a, 32 bits.
  it.each([
    ['', 0x811c9dc5],
    ['a', 0xe40c292c],
    ['b', 0xe70c2de5],
    ['foobar', 0xbf9cf968],
  ])('hashes %j as FNV-1a does', (text, expected) => {
    expect(hash(text)).toBe(expected)
  })

  it('comes from the id alone', () => {
    expect(shapeOf(id(1))).toBe(shapes[hash(id(1)) % 33])
    expect(shapeOf(id(1))).toBe(shapeOf(id(1)))
  })
})

describe('shapes in a group', () => {
  it('are the usual ones while nobody shares one', () => {
    expect(shapesInGroup([join(1)]).get(id(1))).toBe(shapeOf(id(1)))
  })

  it('go to the next free one when taken', () => {
    const joinedAt = '2026-02-01T09:00:00Z'
    const given = shapesInGroup([join(0), { userId: rival(), joinedAt }])
    const usual = shapes.indexOf(shapeOf(id(0)))
    expect(given.get(id(0))).toBe(shapes[usual])
    expect(given.get(rival())).toBe(shapes[(usual + 1) % 33])
  })

  it('are all different for the first 33 people', () => {
    expect(new Set(shapesInGroup(people(33)).values()).size).toBe(33)
  })

  it('repeat only after 33 people', () => {
    const given = shapesInGroup(people(70))
    expect(given.size).toBe(70)
    const counts = shapes.map(
      (shape) => [...given.values()].filter((one) => one === shape).length,
    )
    expect(Math.max(...counts)).toBe(3)
    expect(Math.min(...counts)).toBe(2)
  })

  // The API lists someone who left last, but keeps when they joined.
  it('do not depend on the order people are listed in', () => {
    const listed = people(20)
    expect(shapesInGroup(listed.toReversed())).toEqual(shapesInGroup(listed))
  })

  it('stay the same for everyone else when a person joins', () => {
    const before = shapesInGroup(people(40))
    const after = shapesInGroup(people(41))
    for (const [userId, shape] of before) expect(after.get(userId)).toBe(shape)
  })

  it('follow the time of joining, with or without fractions of a second', () => {
    const given = shapesInGroup([
      { userId: id(0), joinedAt: '2026-01-01T09:00:00.500Z' },
      { userId: rival(), joinedAt: '2026-01-01T09:00:00Z' },
    ])
    expect(given.get(rival())).toBe(shapeOf(rival()))
    expect(given.get(id(0))).not.toBe(shapeOf(id(0)))
  })

  it('follow the id when two people joined at once', () => {
    const joinedAt = '2026-01-01T09:00:00Z'
    const given = shapesInGroup([
      { userId: rival(), joinedAt },
      { userId: id(0), joinedAt },
    ])
    expect(given.get(id(0))).toBe(shapeOf(id(0)))
  })
})
