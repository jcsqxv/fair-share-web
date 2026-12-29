import { Fragment, ViewTransition } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Link, type LinkProps } from 'react-router'

import type { components } from '@/api/schema'
import { appearances, useAppearance } from '@/app/appearance'
import { moves } from '@/app/movement'
import { useIsWide } from '@/app/useIsWide'
import { usePageTitle } from '@/app/usePageTitle'
import { signOut } from '@/auth/signOut'
import { useNewEmail } from '@/auth/useNewEmail'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { RequireCurrencies } from '@/money/RequireCurrencies'
import { LegalLinks } from '@/legal/LegalLinks'
import { AppearanceSection } from './AppearanceSection'
import { ColoursSection } from './ColoursSection'
import { DeleteSection } from './DeleteSection'
import { EmailsSection } from './EmailsSection'
import { GettingPaidSection } from './GettingPaidSection'
import { ProfileSection } from './ProfileSection'
import { sections, type SectionId } from './sections'
import { shapeOf } from './shapes'
import { useAccount } from './useAccount'
import { useOwnPaymentDetails } from './usePaymentDetails'
import { useUnsettledGroups } from './useUnsettledGroups'

type Account = components['schemas']['UserDetailDTO']

/**
 * The sections beside the open one. On a phone, each is a page of its own, and
 * without one there is only the list.
 */
export function AccountPage({ section }: { section?: SectionId }) {
  const account = useAccount()
  useNewEmail()
  const open = section ?? 'appearance'
  const { title } = sections.find(({ id }) => id === open)!
  usePageTitle(section ? `${title}, Your account` : 'Your account')

  return (
    <>
      <div className={section && 'max-md:sr-only'}>
        <PageTitle
          detail={account.data && <WhoAmI account={account.data} />}
          actions={
            <div className={section && 'max-md:hidden'}>
              <SignOut />
            </div>
          }
        >
          Your account
        </PageTitle>
      </div>
      {account.isLoadingError ? (
        <ErrorState
          isInside
          error={account.error}
          what="your account"
          onRetry={() => void account.refetch()}
        />
      ) : !account.data ? (
        <Loading label="Loading your account…" />
      ) : (
        <div className="grid items-start gap-x-[clamp(1.75rem,5*var(--page-part),4rem)] px-5 pb-12 md:grid-cols-[minmax(280px,5fr)_minmax(0,7fr)] md:px-10 md:pt-3">
          <div
            className={`[scrollbar-width:thin] md:sticky md:top-34 md:max-h-[calc(100svh-9.25rem)] md:overflow-y-auto ${section ? 'max-md:hidden' : ''}`}
          >
            <nav aria-label="Your account">
              <SectionList account={account.data} open={open} />
            </nav>
            <div className="mt-4 md:px-4">
              <LegalLinks />
            </div>
          </div>
          <ViewTransition default="none" update={moves({ tab: 'tab' })}>
            <div className="min-w-0">
              {open === 'getting-paid' ? (
                // Its title changes with what is open in it.
                <GettingPaidSection title={title} className="max-md:pt-7.5" />
              ) : (
                <Section
                  key={open}
                  title={title}
                  className={section ? 'max-md:pt-7.5' : 'max-md:hidden'}
                >
                  <SectionBody section={open} account={account.data} />
                </Section>
              )}
            </div>
          </ViewTransition>
        </div>
      )}
    </>
  )
}

function SectionBody({
  section,
  account,
}: {
  section: Exclude<SectionId, 'getting-paid'>
  account: Account
}) {
  switch (section) {
    case 'appearance':
      return <AppearanceSection />
    case 'profile':
      return <ProfileSection account={account} />
    case 'colours':
      return <ColoursSection />
    case 'emails':
      return <EmailsSection account={account} />
    case 'delete':
      return (
        <RequireCurrencies>
          <DeleteSection account={account} />
        </RequireCurrencies>
      )
  }
}

function SectionList({ account, open }: { account: Account; open: SectionId }) {
  const isWide = useIsWide()
  const appearance = useAppearance()
  const unsettled = useUnsettledGroups()?.length ?? 0
  const paid = useOwnPaymentDetails().data
  const { activityEmails, reminderEmails } = account
  const details: Record<SectionId, string> = {
    appearance: appearances.find(({ value }) => value === appearance)!.label,
    profile: `${account.displayName}, ${account.defaultCurrency}`,
    'getting-paid': !paid
      ? 'Where people send it'
      : paid.length === 0
        ? 'Not added yet'
        : [...new Set(paid.map(({ service }) => service))].join(', '),
    colours: 'What they mean',
    emails:
      activityEmails && reminderEmails
        ? 'Activity and reminders'
        : activityEmails
          ? 'Activity only'
          : reminderEmails
            ? 'Reminders only'
            : 'Off',
    delete:
      unsettled > 0
        ? `${unsettled} ${unsettled === 1 ? 'group' : 'groups'} to settle first`
        : 'Can’t be undone',
  }
  return (
    <ul className="border-b">
      {sections.map(({ id, title }) => (
        <Fragment key={id}>
          {id === 'delete' && (
            <Row
              to="/tour"
              title="How FairShare works"
              detail="The tour, in four steps"
            />
          )}
          <Row
            to={`/account/${id}`}
            title={title}
            detail={details[id]}
            // Beside the list they are one page to go back from.
            replace={isWide}
            preventScrollReset={isWide}
            aria-current={isWide && id === open ? 'true' : undefined}
          />
        </Fragment>
      ))}
    </ul>
  )
}

type RowProps = LinkProps & { title: string; detail: string }

const Row = ({ title, detail, ...props }: RowProps) => (
  <li className="border-t">
    <Link
      {...props}
      className="group flex min-h-19 pressable items-center gap-4 py-2.5 -outline-offset-3 md:px-4 md:aria-[current]:bg-muted md:aria-[current]:shadow-[inset_4px_0_0_var(--ink)]"
    >
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block text-lg leading-[1.3] font-medium md:group-aria-[current]:font-bold">
          {title}
        </span>{' '}
        <span className="block text-muted-foreground">{detail}</span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
    </Link>
  </li>
)

/** Which account this is. */
function WhoAmI({ account }: { account: Account }) {
  return (
    <div className="mt-2.5 flex items-center gap-3.5">
      <Avatar shape={shapeOf(account.id)} tone="you" className="size-11" />
      <p className="min-w-0 wrap-anywhere">
        <span className="block text-lg leading-[1.3] font-medium text-foreground">
          {account.displayName}
        </span>
        <span className="block">{account.email}</span>
      </p>
    </div>
  )
}

function SignOut() {
  return (
    <ConfirmDialog
      trigger={<Button variant="outline">Sign out</Button>}
      title="Sign out?"
      description="You’ll need to sign in again to see your groups."
      confirmLabel="Sign out"
      dismissLabel="Stay signed in"
      onConfirm={() => void signOut()}
    />
  )
}
