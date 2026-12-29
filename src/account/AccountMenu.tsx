import { LogOutIcon, UserIcon } from 'lucide-react'
import { Link } from 'react-router'

import { BarMenu } from '@/app/BarMenu'
import { signOut } from '@/auth/signOut'
import { Avatar } from '@/components/ui/avatar'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { firstName } from '@/expenses/draft'
import { shapeOf } from './shapes'
import { useAccount } from './useAccount'

type AccountMenuProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Added to the button. */
  className: string
}

const row =
  'flex min-h-14 w-full cursor-pointer items-center gap-3.5 border-t px-5 py-2 text-left -outline-offset-3 hover:bg-muted md:px-4'

/** The person's name and shape, which open what concerns their account. */
export function AccountMenu({ className, ...menu }: AccountMenuProps) {
  const account = useAccount().data
  const name = account?.displayName
  const label = name ? `${name}, your account` : 'Your account'
  return (
    <BarMenu
      {...menu}
      label="Your account"
      className="md:w-72"
      trigger={
        <button
          type="button"
          aria-label={label}
          data-tip={menu.open ? undefined : label}
          className={`group inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-3 md:ml-2 ${className}`}
        >
          {name && (
            <span className="max-w-40 truncate text-md font-medium group-hover:underline max-md:hidden">
              {firstName(name)}
            </span>
          )}
          {/* Their usual shape, even in a group where it differs. */}
          <Avatar shape={account && shapeOf(account.id)} tone="you" />
        </button>
      }
    >
      {account && (
        <div className="flex items-center gap-3.5 px-5 py-4 md:px-4">
          <Avatar shape={shapeOf(account.id)} tone="you" className="size-11" />
          <p className="min-w-0 wrap-anywhere">
            <span className="block text-lg leading-[1.3] font-bold">
              {account.displayName}
            </span>
            <span className="block text-muted-foreground">{account.email}</span>
          </p>
        </div>
      )}
      <Link
        to="/account"
        onClick={() => menu.onOpenChange(false)}
        className={row}
      >
        <UserIcon aria-hidden="true" className="size-5 shrink-0" />
        Your account
      </Link>
      <ConfirmDialog
        trigger={
          <button type="button" className={row}>
            <LogOutIcon aria-hidden="true" className="size-5 shrink-0" />
            Sign out
          </button>
        }
        title="Sign out?"
        description="You’ll need to sign in again to see your groups."
        confirmLabel="Sign out"
        dismissLabel="Stay signed in"
        onConfirm={() => void signOut()}
      />
    </BarMenu>
  )
}
