import { shapeOf } from '@/account/shapes'
import type { components } from '@/api/schema'

type Group = components['schemas']['GroupSummaryDTO']

/** A group's shape and colour, the same wherever it is in a list. */
export const groupAvatar = ({ createdBy, status, yourBalance }: Group) =>
  ({
    shape: shapeOf(createdBy.id),
    tone:
      status === 'ARCHIVED' || yourBalance === 0
        ? 'quiet'
        : yourBalance > 0
          ? 'you'
          : 'other',
  }) as const
