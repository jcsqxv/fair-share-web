import { Link } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'

export function NotFound() {
  usePageTitle('Page not found')
  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar />
      <main className="flex flex-1 flex-col">
        <PlainPage
          title="Page not found"
          message="The link may be wrong, or the page may have moved."
        >
          <Button asChild size="lg" className="max-md:w-full">
            <Link to="/">Go to Home</Link>
          </Button>
        </PlainPage>
      </main>
    </div>
  )
}
