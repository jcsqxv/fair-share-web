import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { limits, type Side } from './arrange'
import { useSidebars } from './sidebars'

const STEP = 10

type EdgeProps = { side: Side; label: string; controls: string }

/** The edge of a sidebar, to make it wider or narrower. */
export function Edge({ side, label, controls }: EdgeProps) {
  const { resize, ...now } = useSidebars()
  const { least, usual } = limits[side]
  const width = side === 'left' ? now.leftWidth : now.rightWidth
  const most = side === 'left' ? now.leftMost : now.rightMost
  /** Where the drag started. */
  const from = useRef<{ x: number; width: number }>(undefined)
  const [isDragged, setDragged] = useState(false)
  // To the right makes the left one wider, and the right one narrower.
  const way = side === 'left' ? 1 : -1

  const change = (to: number, isDone: boolean) =>
    resize(side, Math.round(Math.max(least, Math.min(to, most))), isDone)

  function drag({ clientX }: PointerEvent) {
    if (!from.current) return
    change(from.current.width + way * (clientX - from.current.x), false)
  }
  function letGo() {
    if (!from.current) return
    from.current = undefined
    setDragged(false)
    change(width, true)
  }
  function press(event: KeyboardEvent) {
    const to = {
      ArrowLeft: width - way * STEP,
      ArrowRight: width + way * STEP,
      Home: least,
      End: most,
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    change(to, true)
  }

  const size = `${width} px${width === most ? ', the widest' : width === least ? ', the narrowest' : ''}`
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-controls={controls}
      aria-valuemin={least}
      aria-valuemax={most}
      aria-valuenow={width}
      aria-valuetext={size}
      data-sidebar
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        from.current = { x: event.clientX, width }
        setDragged(true)
      }}
      onPointerMove={drag}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onLostPointerCapture={letGo}
      onDoubleClick={() => change(usual, true)}
      onKeyDown={press}
      className={`group fixed top-16 bottom-0 z-11 w-3 cursor-col-resize touch-none outline-none select-none ${side === 'left' ? 'left-(--left) -ml-1.75' : 'right-(--right) -mr-1.75'}`}
    >
      <span
        className={`absolute inset-y-0 left-1/2 -translate-x-1/2 bg-ink ${isDragged ? 'w-0.75' : 'w-0 group-hover:w-0.75 group-focus-visible:w-0.75'}`}
      />
      <span
        aria-hidden="true"
        className={`absolute top-1/2 block-ink px-3 py-1.75 text-[0.9375rem] leading-[1.3] whitespace-nowrap ${side === 'left' ? 'left-4' : 'right-4'} ${isDragged ? '' : 'hidden group-focus-visible:block'}`}
      >
        {size}
      </span>
    </div>
  )
}
