import type { room } from './room'

type Room = NonNullable<ReturnType<typeof room>>

/** How many groups there is room for, said before making or joining one. */
export function GroupsLeft({ count, limit, isNear }: Room) {
  return (
    <>
      {isNear ? (
        <strong className="font-bold text-foreground">
          You’re in {count} of {limit} groups.
        </strong>
      ) : (
        `You can be in up to ${limit} groups.`
      )}{' '}
      Archived ones don’t count.
    </>
  )
}
