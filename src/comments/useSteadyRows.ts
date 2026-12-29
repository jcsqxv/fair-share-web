import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * Keeps what the person is reading in its place when rows come or go above it.
 * Not every browser does that by itself.
 */
export function useSteadyRows(
  /** Around the list and whatever is above it. */
  box: RefObject<HTMLElement | null>,
  list: RefObject<HTMLElement | null>,
) {
  /** Set while earlier rows are on their way, to the button that asked. */
  const asked = useRef<Element>(undefined)
  const before = useRef<{ row: Element; top: number }[]>([])

  useLayoutEffect(() => {
    if (!box.current) return
    const start = box.current.getBoundingClientRect().top
    const rows = [...(list.current?.children ?? [])].map((row) => ({
      row,
      top: row.getBoundingClientRect().top - start,
    }))
    const was = before.current
    before.current = rows
    const [first] = was
    if (!first || rows[0]?.row === first.row) return

    const old = was.findLast(({ row }) => row.isConnected)
    const now = rows.find(({ row }) => row === old?.row)
    if (!old || !now) return
    // Otherwise the change is below what is on the screen, or on it.
    if (asked.current || start < 0) scrollQuietly(now.top - old.top)

    const button = asked.current
    if (!button) return
    asked.current = undefined
    const { activeElement } = document
    // They went on to something else while it loaded.
    if (activeElement !== button && activeElement !== document.body) return
    const added = first.row.previousElementSibling
    if (added instanceof HTMLElement) added.focus({ preventScroll: true })
  })

  return {
    /** Call it before loading rows that go above the others. */
    askFrom: (button: Element) => {
      asked.current = button
    },
  }
}

/** Without the browser moving the page for the same reason. */
function scrollQuietly(by: number) {
  const { style } = document.documentElement
  style.setProperty('overflow-anchor', 'none')
  window.scrollBy({ top: by, behavior: 'instant' })
  requestAnimationFrame(() =>
    requestAnimationFrame(() => style.removeProperty('overflow-anchor')),
  )
}
