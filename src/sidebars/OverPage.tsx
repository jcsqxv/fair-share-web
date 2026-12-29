import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Dialog } from 'radix-ui'
import { createPath, useLocation, useNavigate } from 'react-router'

import { useSidebars } from './sidebars'
import type { Side } from './arrange'

type OverPageProps = {
  side: Side
  label: string
  /** The button that opened it, which gets the focus back. */
  buttonId: string
  children: ReactNode
}

/** A sidebar over the page, with a dark layer, where there is no room beside. */
export function OverPage({ side, label, buttonId, children }: OverPageProps) {
  const { over, closeOver } = useSidebars()
  const location = useLocation()
  const navigate = useNavigate()
  /** The link that was chosen. It's followed once the focus is back. */
  const to = useRef<string>(undefined)
  const [isLeaving, setLeaving] = useState(false)
  const isOpen = over === side

  function follow(event: MouseEvent) {
    const { target, metaKey, ctrlKey, shiftKey, altKey } = event
    const link = target instanceof Element && target.closest('a[href]')
    // Those keys open the link in a new tab or window.
    if (!(link instanceof HTMLAnchorElement)) return
    if (metaKey || ctrlKey || shiftKey || altKey) return
    event.preventDefault()
    const { pathname, search, hash } = link
    to.current = createPath({ pathname, search, hash })
    setLeaving(true)
    closeOver()
  }

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(opens) => {
        if (!opens) closeOver()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className={`fixed inset-0 top-16 z-30 bg-[rgb(16_16_19/55%)] ${isLeaving ? '' : 'animate-dark'}`}
        />
        <Dialog.Content
          aria-describedby={undefined}
          onClickCapture={follow}
          onOpenAutoFocus={(event) => {
            // Radix would skip the links.
            event.preventDefault()
            ;(event.currentTarget as HTMLElement)
              .querySelector<HTMLElement>('a, button')
              ?.focus({ preventScroll: true })
            to.current = undefined
            setLeaving(false)
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            document.getElementById(buttonId)?.focus({ preventScroll: true })
            const next = to.current
            to.current = undefined
            if (next && next !== createPath(location)) void navigate(next)
          }}
          className={`fixed top-16 bottom-0 z-30 max-w-[calc(100vw-3rem)] overflow-clip bg-background outline-none ${isLeaving ? '' : side === 'left' ? 'animate-over-[-100%]' : 'animate-over-[100%]'} ${side === 'left' ? 'left-0 w-[max(270px,16.875rem)] border-r' : 'right-0 w-[max(360px,22.5rem)] border-l'}`}
        >
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
