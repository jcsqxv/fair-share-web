import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Dialog } from 'radix-ui'

import { Button } from '@/components/ui/button'
import { whatsAppUrl } from '@/phone/whatsApp'
import { wholeText, type Message } from './messages'

type SendMessageProps = {
  /** The button that sends it. */
  trigger: ReactNode
  title: string
  message: Message
  /** Under the message, what to know before sending it. */
  hint: string
  /** Of the one it's for, if the person may see it. */
  phone?: string | null | undefined
}

/**
 * Hands a message to the person to send: to the share menu of a phone or
 * tablet, or else in a dialog.
 */
export function SendMessage({
  trigger,
  title,
  message,
  hint,
  phone,
}: SendMessageProps) {
  const [isOpen, setIsOpen] = useState(false)
  const text = wholeText(message)

  function send(event: MouseEvent) {
    // The link is in the text, as some apps drop one of them when it's apart.
    const data = { text }
    if (!hasShareMenu(data)) return
    // Keeps the dialog closed.
    event.preventDefault()
    navigator.share(data).catch((error: unknown) => {
      if (!isLeftAlone(error)) setIsOpen(true)
    })
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger asChild onClick={send}>
        {trigger}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgb(16_16_19/55%)]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-135 -translate-1/2 overflow-y-auto bg-popover p-6 text-popover-foreground outline-none md:p-7.5">
          <Dialog.Title className="text-[min(1.75rem,9vw)] leading-tight wrap-anywhere">
            {title}
          </Dialog.Title>
          <Contents message={message} hint={hint} phone={phone} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Forgets that the message was copied once the dialog closes. */
function Contents({
  message,
  hint,
  phone,
}: Pick<SendMessageProps, 'message' | 'hint' | 'phone'>) {
  const [isCopied, setIsCopied] = useState<boolean>()
  const shown = useRef<HTMLParagraphElement>(null)
  const text = wholeText(message)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setIsCopied(true)
    } catch {
      setIsCopied(false)
      // For the keyboard, which can't reach the text to select it.
      if (shown.current) getSelection()?.selectAllChildren(shown.current)
    }
  }

  return (
    <>
      <Dialog.Description asChild>
        <div>
          <p
            ref={shown}
            className="mt-4 bg-muted px-5 py-4 text-lg wrap-anywhere select-all"
          >
            {message.text}{' '}
            {/* Cut off only for the eye: selecting it takes all of it. */}
            <span className="inline-block max-w-full truncate align-bottom underline underline-offset-4">
              {message.link}
            </span>
          </p>
          <p className="mt-4 wrap-anywhere text-muted-foreground">{hint}</p>
        </div>
      </Dialog.Description>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button onClick={() => void copy()}>
          {isCopied ? 'Copied' : 'Copy message'}
        </Button>
        <Button asChild variant="outline">
          <a
            href={whatsAppUrl(phone, text)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>
              Open WhatsApp
              <span className="sr-only">, opens a new tab</span>
            </span>
          </a>
        </Button>
        <Dialog.Close asChild>
          <Button variant="outline">Close</Button>
        </Dialog.Close>
      </div>
      <p aria-live="polite" className={isCopied === false ? 'mt-4' : 'sr-only'}>
        {isCopied === true && 'Message copied'}
        {isCopied === false && 'Couldn’t copy it. Copy the message yourself.'}
      </p>
    </>
  )
}

/** Computers have one too, but there the dialog has more to offer. */
const hasShareMenu = (data: ShareData) =>
  window.matchMedia('(pointer: coarse)').matches &&
  // Missing in some browsers, and without HTTPS.
  typeof navigator.canShare === 'function' &&
  navigator.canShare(data)

/** The person closed the menu, or it's still open from the press before. */
const isLeftAlone = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'AbortError' || error.name === 'InvalidStateError')
