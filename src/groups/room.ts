/** What is near a limit: this many left, or fewer. */
const NEAR = 5

/** What is left under a limit of the API's. Nothing where there is none. */
export function room(count: number, limit: number | null | undefined) {
  if (limit == null) return undefined
  // A limit can be lowered to below what someone has.
  const left = Math.max(limit - count, 0)
  return {
    count,
    limit,
    left,
    isNear: left > 0 && left <= NEAR,
    isFull: left === 0,
  }
}

/** For someone with no room, who may be above a limit that was lowered. */
export const mostGroups = ({ count }: { count: number }) =>
  `You’re in ${count} ${count === 1 ? 'group' : 'groups'}, and that’s the most`
