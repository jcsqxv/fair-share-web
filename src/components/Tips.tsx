import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const WAIT = 450
/** From one straight to the next. */
const WAIT_NEXT = 80
const GAP = 8

/** What has something to say: `data-tip`, or `data-tip-cut` once cut short. */
function findTip(element: Element | null | undefined): HTMLElement | undefined {
  const found = element?.closest<HTMLElement>('[data-tip], [data-tip-cut]')
  if (!found) return undefined
  return textOf(found) ? found : undefined
}

const textOf = (element: HTMLElement) =>
  element.dataset.tip ||
  (element.scrollWidth > element.clientWidth ? element.textContent.trim() : '')

/**
 * Shows the words in an element's `data-tip` above or below it, or beside it with
 * `data-tip-side="right"`: after a moment with a
 * mouse, at once with the keyboard, never by touch. They have to be somewhere
 * else too, so screen readers don't get them twice.
 */
export function Tips() {
  const [tip, setTip] = useState<{ on: HTMLElement; text: string }>()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let over: HTMLElement | undefined
    let isOpen = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const show = (on: HTMLElement) => {
      over = on
      isOpen = true
      setTip({ on, text: textOf(on) })
    }
    const hide = () => {
      clearTimeout(timer)
      over = undefined
      isOpen = false
      setTip(undefined)
    }
    const listeners = new AbortController()
    const on = <Type extends keyof WindowEventMap>(
      type: Type,
      listener: (event: WindowEventMap[Type]) => void,
    ) =>
      window.addEventListener(type, listener, {
        signal: listeners.signal,
        // Before a dialog, which would close with the same Escape.
        capture: true,
        passive: type !== 'keydown',
      })
    on('pointermove', ({ pointerType, target }) => {
      if (pointerType === 'touch') return
      const found = target instanceof Element ? findTip(target) : undefined
      if (found === over) return
      const wait = isOpen ? WAIT_NEXT : WAIT
      hide()
      over = found
      if (found) {
        timer = setTimeout(() => {
          if (found.isConnected) show(found)
        }, wait)
      }
    })
    on('focusin', ({ target }) => {
      hide()
      if (!(target instanceof Element) || !target.matches(':focus-visible'))
        return
      const found = findTip(target)
      if (found) show(found)
    })
    on('focusout', hide)
    on('pointerdown', hide)
    on('scroll', hide)
    on('keydown', (event) => {
      if (!isOpen) return
      hide()
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
    })
    return () => {
      clearTimeout(timer)
      listeners.abort()
    }
  }, [])

  useLayoutEffect(() => {
    const own = box.current
    if (!tip || !own) return
    // Above dialogs, where the browser can.
    own.showPopover?.()
    const at = tip.on.getBoundingClientRect()
    const { width, height } = own.getBoundingClientRect()
    if (tip.on.dataset.tipSide === 'right') {
      own.style.left = `${at.right + GAP}px`
      own.style.top = `${at.top + (at.height - height) / 2}px`
      return
    }
    const isAbove = at.top > height + GAP * 1.5
    const middle = at.left + (at.width - width) / 2
    own.style.left = `${Math.max(GAP, Math.min(window.innerWidth - width - GAP, middle))}px`
    own.style.top = `${isAbove ? at.top - height - GAP : at.bottom + GAP}px`
  }, [tip])

  if (!tip) return null
  return (
    <div
      key={tip.text}
      ref={box}
      popover="manual"
      aria-hidden="true"
      data-slot="tip"
      className="pointer-events-none fixed inset-auto m-0 max-w-[min(17.5rem,calc(100vw-1rem))] animate-tip block-ink px-3 py-1.75 text-[0.9375rem] leading-[1.3]"
    >
      {tip.text}
    </div>
  )
}
