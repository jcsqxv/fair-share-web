import { useLocation, useNavigate, useRouteError } from 'react-router'

import { MissingPage } from '@/app/lazyPages'
import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'

/**
 * In place of a page that crashed. It uses no data, which could be what broke
 * it, and leaves the error itself to the console.
 */
export function CrashPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const error = useRouteError()
  usePageTitle('Something went wrong')

  return (
    <PlainPage
      isAlert
      shapes="broken"
      title="Something went wrong"
      message="Try again, or go to Home."
    >
      <div className="flex flex-wrap gap-2.5 max-md:*:grow">
        <Button
          size="lg"
          // Opening the same address again draws the page from the start.
          // Code that didn't arrive needs the app loaded again.
          onClick={() =>
            error instanceof MissingPage
              ? window.location.reload()
              : void navigate(location, {
                  replace: true,
                  state: location.state,
                })
          }
        >
          Try again
        </Button>
        <Button asChild size="lg" variant="outline">
          {/* Loads the app afresh, so that nothing broken comes along. */}
          <a href="/">Go to Home</a>
        </Button>
      </div>
    </PlainPage>
  )
}

/** For a crash that took the top bar with it. */
export function CrashScreen() {
  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar />
      <main className="flex flex-1 flex-col">
        <CrashPage />
      </main>
    </div>
  )
}
