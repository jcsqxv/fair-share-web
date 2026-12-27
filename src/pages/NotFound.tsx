import { Link } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'

export function NotFound() {
  usePageTitle('Page not found')
  return (
    <>
      <LogoBar />
      <main>
        <PlainPage
          title="Page not found"
          message="The link may be wrong, or the page may have moved."
        >
          <Button asChild size="lg" className="max-md:w-full">
            <Link to="/">Go to your groups</Link>
          </Button>
        </PlainPage>
      </main>
    </>
  )
}
