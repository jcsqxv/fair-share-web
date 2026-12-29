import type { Activity } from './useActivity'

/** The page of what it was about, when that has one. */
export function linkTo(
  { resourceType, resourceId }: Activity,
  groupId: string,
) {
  const parts: Partial<Record<Activity['resourceType'], string>> = {
    EXPENSE: 'expenses',
    SETTLEMENT: 'settlements',
    RECURRING_EXPENSE: 'recurring-expenses',
  }
  const part = parts[resourceType]
  return part && `/groups/${groupId}/${part}/${resourceId}`
}
