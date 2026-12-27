/**
 * Everyone's share in minor units, as the API will work it out: what doesn't
 * divide goes to the first people, one unit each. Null when there isn't at
 * least one unit for everyone, which the API refuses.
 */
export function equalSplit(amount: number, people: number): number[] | null {
  return people < 1 || amount < people ? null : shareOut(amount, people)
}

/** The same, but the last people get nothing when there isn't enough. */
export function shareOut(amount: number, people: number): number[] {
  const base = Math.floor(amount / people)
  const remainder = amount % people
  return Array.from({ length: people }, (_, index) =>
    index < remainder ? base + 1 : base,
  )
}
