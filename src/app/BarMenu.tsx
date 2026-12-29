import { useRef, type ReactNode } from 'react'
import { Popover } from 'radix-ui'

type BarMenuProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The button in the bar that opens it. */
  trigger: ReactNode
  /** What screen readers call the menu. */
  label: string
  /** How wide, beside the button. A phone gives it all of the screen. */
  className: string
  children: ReactNode
}

/** A panel below the bar, which opens from a button in it. */
export function BarMenu({
  open,
  onOpenChange,
  trigger,
  label,
  className,
  children,
}: BarMenuProps) {
  const panel = useRef<HTMLDivElement>(null)
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      {/* As high as the bar, so that the panel starts below it. */}
      <Popover.Anchor className="flex shrink-0 items-center self-stretch">
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          ref={panel}
          align="end"
          aria-label={label}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            // The panel, as what's in it may still be loading.
            event.preventDefault()
            panel.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            // A page that just opened has taken the focus itself.
            const { activeElement } = document
            if (activeElement && activeElement !== document.body) {
              event.preventDefault()
            }
          }}
          className={`z-40 max-h-(--radix-popover-content-available-height) animate-tip overflow-y-auto border-x border-b border-ink bg-popover text-popover-foreground outline-none [scrollbar-width:thin] max-md:w-screen max-md:border-x-0 ${className}`}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
