import { useQuery } from '@tanstack/react-query'
import { useAuth } from 'react-oidc-context'
import { Link, Outlet } from 'react-router'

import { api, unwrap } from '@/api/client'
import { Button } from '@/components/ui/button'

export function Layout() {
  const auth = useAuth()
  const account = useQuery({
    queryKey: ['account'],
    queryFn: () => unwrap(api.GET('/api/v1/account')),
  })

  return (
    <div className="mx-auto max-w-4xl p-6">
      <header className="mb-8 flex items-center gap-4">
        <Link to="/" className="mr-auto text-lg font-semibold">
          FairShare
        </Link>
        {account.isError && (
          <span role="alert" className="text-sm text-destructive">
            {account.error.message}
          </span>
        )}
        <span className="text-sm">{account.data?.displayName}</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void auth.signoutRedirect()}
        >
          Sign out
        </Button>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
