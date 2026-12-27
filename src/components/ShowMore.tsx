import { useEffect, useRef } from 'react'

import { Button } from './ui/button'

type ShowMoreProps = {
  shown: number
  total: number
  /** How many it starts with. */
  first: number
  isLoading?: boolean
  onMore: () => void
  /** Goes back to the first part. */
  onLess: () => void
}

/**
 * Under a list that starts with a part of it. Put it in the same element as
 * the list, as the focus goes to the first row it adds.
 */
export function ShowMore({
  shown,
  total,
  first,
  isLoading = false,
  onMore,
  onLess,
}: ShowMoreProps) {
  const more = useRef<HTMLButtonElement>(null)
  const pressed = useRef<
    { button: Element; list: Element; rows: number } | 'less'
  >(undefined)

  useEffect(() => {
    if (!pressed.current) return
    if (pressed.current === 'less') {
      pressed.current = undefined
      more.current?.focus({ preventScroll: true })
      more.current?.scrollIntoView({ block: 'center' })
      return
    }
    const { button, list, rows } = pressed.current
    const added = list.querySelectorAll('li')[rows]
    if (!added) return
    pressed.current = undefined
    // They went on to something else while it loaded.
    const { activeElement } = document
    if (activeElement !== button && activeElement !== document.body) return
    const target = added.querySelector<HTMLElement>('a, button') ?? added
    if (target === added) added.tabIndex = -1
    target.focus({ preventScroll: true })
  }, [shown])

  const hasMore = shown < total
  const hasLess = shown > first
  if (!hasMore && !hasLess) return null
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4.5 gap-y-2">
      {hasMore && (
        <Button
          ref={more}
          variant="outline"
          // Not disabled while it loads, as that would lose the focus.
          aria-disabled={isLoading || undefined}
          onClick={({ currentTarget }) => {
            if (isLoading) return
            const list = currentTarget.parentElement?.parentElement
            if (list) {
              pressed.current = {
                button: currentTarget,
                list,
                rows: list.querySelectorAll('li').length,
              }
            }
            onMore()
          }}
        >
          {isLoading ? 'Loading…' : 'Show more'}
        </Button>
      )}
      {hasLess && (
        <Button
          variant="outline"
          onClick={() => {
            pressed.current = 'less'
            onLess()
          }}
        >
          Show less
        </Button>
      )}
      <span>{hasMore ? `${shown} of ${total}` : `All ${total}`}</span>
    </div>
  )
}
