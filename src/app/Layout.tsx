import { useEffect, useLayoutEffect, useRef, ViewTransition } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { describeError } from '@/api/describeError'
import { ErrorReference } from '@/components/ErrorReference'
import { Tips } from '@/components/Tips'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { LeftSidebar } from '@/sidebars/LeftSidebar'
import { RightSidebar } from '@/sidebars/RightSidebar'
import { SidebarsProvider } from '@/sidebars/SidebarsProvider'
import { MessageProvider } from './MessageProvider'
import { moves } from './movement'
import { usePlace } from './place'
import { TopBar } from './TopBar'
import { VisitedProvider } from './VisitedProvider'

const pageMoves = moves({
  in: 'page-in',
  back: 'page-back',
  up: 'page-up',
  down: 'page-down',
  tab: 'page-still',
})

export function Layout() {
  const account = useAccount()

  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  // Choosing from a list beside what it shows keeps the focus in the list.
  const spot = usePlace().spot ?? pathname
  const shown = useRef(spot)

  // The old page fades where it was, however far it was scrolled.
  const scrolled = useRef(0)
  useEffect(() => {
    const note = () => {
      scrolled.current = window.scrollY
    }
    note()
    window.addEventListener('scroll', note, { passive: true })
    return () => window.removeEventListener('scroll', note)
  }, [])
  useLayoutEffect(() => {
    document.documentElement.style.setProperty(
      '--scrolled-by',
      `${window.scrollY - scrolled.current}px`,
    )
  }, [pathname])

  // Without a page load, focus would stay on a link that may be gone. The
  // first page is left alone, as the browser starts at its top anyway.
  useEffect(() => {
    if (shown.current === spot) return
    shown.current = spot
    const target =
      main.current?.querySelector<HTMLElement>('[data-takes-focus]') ??
      main.current
    target?.focus({ preventScroll: true })
  }, [spot])

  return (
    <VisitedProvider>
      <SidebarsProvider>
        <div className="flex min-h-svh flex-col">
          <ScrollRestoration />
          <Tips />
          <TopBar />
          <LeftSidebar />
          <MessageProvider page={main}>
            {(message) => (
              <ViewTransition default="none" update={pageMoves}>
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
                      <ErrorReference error={account.error} />
                    </Notice>
                  )}
                  {/* Pages lay themselves out by its width. Not on a phone, where
                    it could hold what is fixed to the window. */}
                  <div className="flex min-w-0 flex-1 flex-col md:@container/page">
                    <Outlet />
                  </div>
                </main>
              </ViewTransition>
            )}
          </MessageProvider>
          <RightSidebar />
        </div>
      </SidebarsProvider>
    </VisitedProvider>
  )
}
