import { useRef, type ReactNode } from 'react'
import { AlertDialog } from 'radix-ui'

import { Button } from './button'

type ConfirmDialogProps = {
  /** The button that opens the dialog. */
  trigger?: ReactNode
  /** Without a button: whether it's open. */
  open?: boolean
  /** Closed without confirming. */
  onDismiss?: () => void
  title: string
  description: ReactNode
  /** What confirming does, such as "Delete expense". */
  confirmLabel: string
  /** For when "Cancel" could mean either button. */
  dismissLabel?: string
  destructive?: boolean
  onConfirm: () => void
}

export function ConfirmDialog({
  trigger,
  open,
  onDismiss,
  title,
  description,
  confirmLabel,
  dismissLabel = 'Cancel',
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) {
  // Without a button to go back to, focus returns to where it was.
  const from = useRef<HTMLElement | null>(null)
  const isDismissed = useRef(false)
  const dismiss = () => {
    isDismissed.current = true
    onDismiss?.()
  }
  return (
    <AlertDialog.Root {...(open !== undefined && { open })}>
      {trigger && <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>}
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-[rgb(16_16_19/55%)]" />
        <AlertDialog.Content
          onEscapeKeyDown={dismiss}
          onOpenAutoFocus={() => {
            isDismissed.current = false
            from.current = document.activeElement as HTMLElement | null
          }}
          onCloseAutoFocus={(event) => {
            if (trigger) return
            event.preventDefault()
            if (isDismissed.current) {
              from.current?.focus({ preventScroll: true })
            }
          }}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-1/2 flex-col gap-4 overflow-y-auto bg-popover p-6 text-popover-foreground outline-none"
        >
          <AlertDialog.Title className="text-[1.75rem] leading-tight wrap-anywhere">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mb-2 text-[1.0625rem] text-muted-foreground">
            {description}
          </AlertDialog.Description>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" onClick={dismiss}>
                {dismissLabel}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant={destructive ? 'destructive' : 'default'}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
