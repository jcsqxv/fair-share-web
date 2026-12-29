import { useMemo } from 'react'

import { shapesInGroup, type Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { useGroups } from './useGroups'

type Group = components['schemas']['GroupSummaryDTO']

/**
 * A shape for each of the person's groups, by id. No two of the first 33 share
 * one. Worked out from all of them, archived ones too, never from a search, or
 * shapes would change with what is on the screen.
 */
export function useGroupShapes(): ReadonlyMap<string, Shape> {
  const { data } = useGroups()
  return useMemo(
    () =>
      shapesInGroup(
        (data ?? []).map(({ id, createdAt }) => ({
          userId: id,
          joinedAt: createdAt,
        })),
      ),
    [data],
  )
}

/** A group's shape and colour, the same wherever it is in a list. */
export const groupAvatar = (
  { id, status, yourBalance }: Group,
  shapes: ReadonlyMap<string, Shape>,
) =>
  ({
    shape: shapes.get(id),
    tone:
      status === 'ARCHIVED' || yourBalance === 0
        ? 'quiet'
        : yourBalance > 0
          ? 'you'
          : 'other',
  }) as const
