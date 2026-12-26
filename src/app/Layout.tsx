import { BellIcon, LogOutIcon } from 'lucide-react'
import { useAuth } from 'react-oidc-context'
import { Link, Outlet } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { describeError } from '@/api/describeError'
import { Logo } from '@/components/Logo'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

const focusRing =
  'rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring'

export function Layout() {
  const auth = useAuth()
  const account = useAccount()
  const name = account.data?.displayName ?? ''

  return (
    <>
      <header className="border-b bg-card">
        <div className="mx-auto flex min-h-16 max-w-280 items-center gap-1 px-4 sm:gap-2 sm:px-8">
          <Link
            to="/"
            className={`mr-auto inline-flex min-h-11 items-center ${focusRing}`}
          >
            <Logo className="max-sm:text-lg" />
            <span className="sr-only">, your groups</span>
          </Link>
          <Link
            to="/notifications"
            className={`inline-flex size-11 items-center justify-center ${focusRing}`}
          >
            <BellIcon aria-hidden="true" className="size-5.5" />
            <span className="sr-only">Notifications</span>
          </Link>
          <Link
            to="/account"
            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-1 font-semibold ${focusRing}`}
          >
            <Avatar name={name} src={account.data?.avatarUrl} />
            <span className="max-w-48 truncate max-sm:sr-only">{name}</span>
            <span className="sr-only">Your account</span>
          </Link>
          <Button
            variant="outline"
            className="max-sm:w-11 max-sm:border-transparent max-sm:px-0"
            onClick={() => void auth.signoutRedirect()}
          >
            <LogOutIcon aria-hidden="true" className="sm:hidden" />
            <span className="max-sm:sr-only">Sign out</span>
          </Button>
        </div>
      </header>
      <main className="mx-auto flex max-w-280 flex-col gap-5 px-4 pt-5 pb-8 sm:gap-7 sm:px-8 sm:pt-9 sm:pb-14">
        {account.isLoadingError && (
          <Notice
            role="alert"
            tone="error"
            action={
              <Button variant="outline" onClick={() => void account.refetch()}>
                Try again
              </Button>
            }
          >
            {describeError(account.error, 'your account').title}
          </Notice>
        )}
        <Outlet />
      </main>
    </>
  )
}
