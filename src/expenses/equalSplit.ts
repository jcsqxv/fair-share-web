/**
 * Everyone's share in minor units, as the API will work it out: what doesn't
 * divide goes to the first people, one unit each. Null when there isn't at
 * least one unit for everyone, which the API refuses.
 */
export function equalSplit(amount: number, people: number): number[] | null {
  if (people < 1 || amount < people) return null
  const base = Math.floor(amount / people)
  const remainder = amount % people
  return Array.from({ length: people }, (_, index) =>
    index < remainder ? base + 1 : base,
  )
}
