import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { describeError } from '@/api/describeError'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { TopBar } from './TopBar'
import { VisitedProvider } from './VisitedProvider'

export function Layout() {
  const account = useAccount()

  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const shown = useRef(pathname)

  // Without a page load, focus would stay on a link that may be gone. The
  // first page is left alone, as the browser starts at its top anyway.
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <VisitedProvider>
      <div className="flex min-h-svh flex-col">
        <ScrollRestoration />
        <TopBar />
        <main
          ref={main}
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col outline-none"
        >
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
      </div>
    </VisitedProvider>
  )
}
