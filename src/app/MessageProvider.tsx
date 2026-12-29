import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useLocation } from 'react-router'

import { ErrorReference } from '@/components/ErrorReference'
import { ApiError } from '@/api/errors'
import { MessagesContext, type Tell, type Telling } from './messages'

/** How long a message stays, and with it the way back. */
const STAYS = 6000

type Message = Telling & {
  text: string
  /** So that the same words twice are announced twice. */
  count: number
}

type MessageProviderProps = {
  /** Where the focus goes when a message that has it goes away. */
  page: RefObject<HTMLElement | null>
  /** Given the message, to put before what is on the page. */
  children: (message: ReactNode) => ReactNode
}

/** Shows one message at a time: the next takes the place of the one before. */
export function MessageProvider({ page, children }: MessageProviderProps) {
  const [message, setMessage] = useState<Message>()
  const [isUndone, setUndone] = useState(false)
  const count = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** What waits until it can no longer be taken back. */
  const waiting = useRef<() => void>(undefined)
  const box = useRef<HTMLDivElement>(null)

  const close = useCallback(() => {
    clearTimeout(timer.current)
    const send = waiting.current
    waiting.current = undefined
    if (box.current?.contains(document.activeElement)) {
      page.current?.focus({ preventScroll: true })
    }
    setMessage(undefined)
    send?.()
  }, [page])

  const start = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(close, STAYS)
  }, [close])

  const tell = useCallback<Tell>(
    (text, telling = {}) => {
      close()
      count.current += 1
      waiting.current = telling.send
      setUndone(false)
      setMessage({ ...telling, text, count: count.current })
      if (!telling.isProblem) start()
    },
    [close, start],
  )

  async function undo() {
    waiting.current = undefined
    close()
    try {
      await message?.undo?.()
      setUndone(true)
    } catch (error) {
      tell(describeUndoError(error), { isProblem: true, error })
    }
  }

  // What waits can't be taken back from another page, or once this one is gone.
  const { pathname } = useLocation()
  const from = useRef(pathname)
  useEffect(() => {
    if (from.current === pathname) return
    from.current = pathname
    if (waiting.current) close()
  }, [pathname, close])
  useEffect(() => {
    const leave = () => {
      if (document.visibilityState === 'hidden' && waiting.current) close()
    }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [close])

  useEffect(() => {
    if (message?.takesFocus) box.current?.focus({ preventScroll: true })
  }, [message])

  const about = message?.about
  const value = useMemo(() => ({ tell, about }), [tell, about])
  return (
    <MessagesContext value={value}>
      {children(
        <div
          ref={box}
          role="status"
          tabIndex={-1}
          className="fixed bottom-23 left-[calc(50%+(var(--left)-var(--right))/2)] z-20 w-max max-w-[calc(var(--page-room)-2rem)] -translate-x-1/2 outline-none md:bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          {message ? (
            <div
              key={message.count}
              role={message.isProblem ? 'alert' : undefined}
              className="flex min-h-14 animate-message items-center gap-2 block-ink py-1 pr-2 pl-5 font-medium [view-transition-name:message]"
            >
              <span className="min-w-0 py-2 pr-3 wrap-anywhere">
                {message.text}
                <ErrorReference error={message.error} onInk />
              </span>
              {message.isProblem ? (
                <MessageButton onClick={close}>Close</MessageButton>
              ) : (
                message.undo && (
                  <MessageButton
                    onClick={() => void undo()}
                    // Nobody should have to race for it.
                    onHold={() => clearTimeout(timer.current)}
                    onRelease={start}
                  >
                    Undo
                  </MessageButton>
                )
              )}
            </div>
          ) : (
            isUndone && <span className="sr-only">Undone</span>
          )}
        </div>,
      )}
    </MessagesContext>
  )
}

type MessageButtonProps = {
  onClick: () => void
  onHold?: () => void
  onRelease?: () => void
  children: string
}

function MessageButton({
  onClick,
  onHold,
  onRelease,
  children,
}: MessageButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      onFocus={onHold}
      onBlur={onRelease}
      onPointerEnter={onHold}
      onPointerLeave={onRelease}
      className="min-h-12 shrink-0 cursor-pointer px-3 underline underline-offset-4 -outline-offset-3 hover:decoration-2"
    >
      {children}
    </button>
  )
}

function describeUndoError(error: unknown): string {
  if (error instanceof ApiError && error.code === 'EDIT_CONFLICT') {
    return 'Someone changed it since, so that can’t be undone.'
  }
  return error instanceof ApiError && error.status < 500
    ? 'That couldn’t be undone, so it stays as it is.'
    : 'We can’t tell whether that was undone. Check it when you’re back online.'
}
