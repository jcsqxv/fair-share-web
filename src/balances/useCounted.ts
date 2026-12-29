import { useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useState } from 'react'

import { useHidden } from '@/money/hidden'

const LASTS = 700

/**
 * What to show while a balance counts from what it last was to `total`.
 * Nothing once it's there. `step` is the smallest amount to show.
 */
export function useCounted(
  groupId: string,
  total: number,
  step: number,
): number | undefined {
  const queryClient = useQueryClient()
  const [shown, setShown] = useState<number>()
  const isHidden = useHidden()

  useLayoutEffect(() => {
    // Kept with the person's other data, so that it goes when they sign out.
    const key = ['shown-balance', groupId]
    const before = queryClient.getQueryData<number>(key)
    const isStill = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (before === undefined || before === total || isStill || isHidden) {
      queryClient.setQueryData(key, total)
      return
    }
    // From nothing, when they used to owe and now are owed.
    const from = Math.sign(before) === Math.sign(total) ? before : 0
    const start = performance.now()
    let frame = 0
    const count = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - start) / LASTS))
      if (part === 1) {
        queryClient.setQueryData(key, total)
        setShown(undefined)
        return
      }
      const amount = from + (total - from) * (1 - (1 - part) ** 3)
      setShown(Math.abs(Math.round(amount / step) * step))
      frame = requestAnimationFrame(count)
    }
    count(start)
    return () => {
      cancelAnimationFrame(frame)
      setShown(undefined)
    }
  }, [queryClient, groupId, total, step, isHidden])

  return shown
}
