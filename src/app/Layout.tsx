import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { describeError } from '@/api/describeError'
import { Tips } from '@/components/Tips'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { MessageProvider } from './MessageProvider'
import { usePlace } from './place'
import { TopBar } from './TopBar'
import { VisitedProvider } from './VisitedProvider'

export function Layout() {
  const account = useAccount()

  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  // Choosing from a list beside what it shows keeps the focus in the list.
  const spot = usePlace().spot ?? pathname
  const shown = useRef(spot)

  // Without a page load, focus would stay on a link that may be gone. The
  // first page is left alone, as the browser starts at its top anyway.
  useEffect(() => {
    if (shown.current === spot) return
    shown.current = spot
    main.current?.focus({ preventScroll: true })
  }, [spot])

  return (
    <VisitedProvider>
      <div className="flex min-h-svh flex-col">
        <ScrollRestoration />
        <Tips />
        <TopBar />
        <MessageProvider page={main}>
          {(message) => (
            <main
              ref={main}
              tabIndex={-1}
              className="flex min-w-0 flex-1 flex-col outline-none"
            >
              {/* First, so that its Undo is the next stop after a page opens. */}
              {message}
              {account.isLoadingError && (
                <Notice
                  role="alert"
                  tone="problem"
                  action={
                    <Button
                      variant="outline"
                      onClick={() => void account.refetch()}
                    >
                      Try again
                    </Button>
                  }
                >
                  {describeError(account.error, 'your account').title}
                </Notice>
              )}
              <Outlet />
            </main>
          )}
        </MessageProvider>
      </div>
    </VisitedProvider>
  )
}
