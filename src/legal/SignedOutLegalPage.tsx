import { useEffect, useRef } from 'react'
import { ScrollRestoration, useLocation } from 'react-router'

import { LogoBar } from '@/components/Logo'
import { LegalPage } from './LegalPage'

/** With only the logo on top, for anyone who isn't signed in. */
export function SignedOutLegalPage() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const shown = useRef(pathname)
  // Without a page load, focus would stay on a link that is gone.
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    main.current?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <div className="flex min-h-svh flex-col">
      <ScrollRestoration />
      <LogoBar isLink />
      <main ref={main} tabIndex={-1} className="flex-1 outline-none">
        <LegalPage name={pathname.startsWith('/terms') ? 'terms' : 'privacy'} />
      </main>
    </div>
  )
}
