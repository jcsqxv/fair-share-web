import { Link } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { BrokenLogoMark } from '@/components/Logo'
import { SplitPage } from '@/components/SplitPage'
import { Button } from '@/components/ui/button'

export function NotFound() {
  usePageTitle('Page not found')
  return (
    <main className="flex min-h-svh flex-col">
      <SplitPage
        art={<BrokenLogoMark className="w-full" />}
        artClassName="block-problem"
      >
        <h1 className="text-[min(2.875rem,11.5vw)] leading-none md:text-[min(4.5rem,4.7vw)]">
          Page not found
        </h1>
        <p className="mt-4.5 mb-6.5 max-w-[38ch] text-lg text-muted-foreground md:text-xl">
          The link may be wrong, or the page may have moved.
        </p>
        <Button asChild variant="strong" className="min-h-13.5 self-start px-7">
          <Link to="/">Go to your groups</Link>
        </Button>
      </SplitPage>
    </main>
  )
}
