import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import type { Option } from './useChoices'

/** Anyone, the person, then everyone else who is or was in a group. */
export const peopleOptions = (
  members: readonly components['schemas']['GroupMemberDTO'][],
  shapes: ReadonlyMap<string, Shape>,
  you: string | undefined,
): Option[] => [
  { value: '', label: 'Anyone' },
  ...members
    .toSorted((a, b) => Number(b.userId === you) - Number(a.userId === you))
    .map(({ userId, displayName, status }) => ({
      value: userId,
      label:
        userId === you
          ? 'You'
          : status === 'ACTIVE'
            ? displayName
            : `${displayName} (left)`,
      shape: shapes.get(userId),
      isYou: userId === you,
    })),
]
