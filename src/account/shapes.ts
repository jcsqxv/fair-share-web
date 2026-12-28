type Turn = 0 | 90 | 180 | 270

export type Shape = {
  name: string
  /** Drawn in a square of 100 by 100, with the even-odd fill rule. */
  path: string
  /** Degrees clockwise around the middle of the square. */
  turn: Turn
}

const everyWay = [0, 90, 180, 270] as const

// Each shape with only the turns that look different.
const bases: [name: string, turns: readonly Turn[], path: string][] = [
  ['quarter', everyWay, 'M0 100A100 100 0 0 1 100 0V100Z'],
  ['circle', [0], 'M50 0A50 50 0 1 1 49.9 0Z'],
  ['domes', everyWay, 'M0 50A50 50 0 0 1 100 50ZM0 100A50 50 0 0 1 100 100Z'],
  [
    'arch',
    everyWay,
    'M0 100V50A50 50 0 0 1 100 50V100H68V50A18 18 0 0 0 32 50V100Z',
  ],
  ['ring', [0], 'M50 0A50 50 0 1 1 49.9 0ZM50 27A23 23 0 1 0 50.1 27Z'],
  ['leaf', [0, 90], 'M0 0H50A50 50 0 0 1 100 50V100H50A50 50 0 0 1 0 50Z'],
  ['hourglass', [0, 90], 'M0 0H100L50 50L100 100H0L50 50Z'],
  ['stairs', everyWay, 'M0 100V66.7H33.3V33.3H66.7V0H100V100Z'],
  ['triangle', everyWay, 'M0 100L100 0V100Z'],
  [
    'dots',
    [0],
    'M25 0A25 25 0 1 1 24.9 0ZM75 0A25 25 0 1 1 74.9 0ZM25 50A25 25 0 1 1 24.9 50ZM75 50A25 25 0 1 1 74.9 50Z',
  ],
  ['chevron', everyWay, 'M0 0L50 50L100 0V50L50 100L0 50Z'],
  ['plus', [0], 'M33 0H67V33H100V67H67V100H33V67H0V33H33Z'],
  ['diamond', [0], 'M50 0L100 50L50 100L0 50Z'],
]

/**
 * Never add, remove or reorder these: a person's shape is a place in this
 * list. Turns sit together, so whoever finds theirs taken often gets it turned.
 */
export const shapes: readonly Shape[] = bases.flatMap(([name, turns, path]) =>
  turns.map((turn) => ({ name, path, turn })),
)

/** One for a picture, the way up it is drawn. */
export const shapeNamed = (name: string): Shape =>
  shapes.find((shape) => shape.name === name && shape.turn === 0)!

/** FNV-1a, 32 bits. Ids are plain ASCII, so a character is a byte. */
export function hash(text: string): number {
  let value = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193)
  }
  return value >>> 0
}

const usualPlace = (userId: string) => hash(userId) % shapes.length

/** A person's usual shape, for anywhere outside a group. */
export const shapeOf = (userId: string): Shape => shapes[usualPlace(userId)]!

type Member = { userId: string; joinedAt: string }

/**
 * Everyone's shape in one group, by user id. No two of the first 33 people
 * share one. Pass former members too, or shapes change when someone leaves.
 */
export function shapesInGroup(members: readonly Member[]): Map<string, Shape> {
  const byJoining = members.toSorted(
    (a, b) =>
      // As times: as text, "09:00:00.5Z" would come before "09:00:00Z".
      Date.parse(a.joinedAt) - Date.parse(b.joinedAt) ||
      (a.userId < b.userId ? -1 : 1),
  )
  const given = new Map<string, Shape>()
  const taken = new Set<number>()
  for (const { userId } of byJoining) {
    // All in use, so the next 33 people share them out again.
    if (taken.size === shapes.length) taken.clear()
    let place = usualPlace(userId)
    while (taken.has(place)) place = (place + 1) % shapes.length
    taken.add(place)
    given.set(userId, shapes[place]!)
  }
  return given
}
