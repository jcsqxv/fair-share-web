import { Link } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { Button } from '@/components/ui/button'

export function NotFound() {
  usePageTitle('Page not found')
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-3xl">Page not found</h1>
      <p className="text-muted-foreground">
        The link may be wrong, or the page may have moved.
      </p>
      <Button asChild variant="outline">
        <Link to="/">Go to your groups</Link>
      </Button>
    </main>
  )
}
