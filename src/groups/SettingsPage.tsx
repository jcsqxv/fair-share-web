import { ChevronRightIcon } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { Fact, Facts, Section } from '@/components/Section'
import { currencyInWords } from '@/money/describeCurrency'
import { ArchiveGroup } from './ArchiveGroup'
import { EditDetails } from './EditDetails'
import { LeaveGroup } from './LeaveGroup'
import { useGroup } from './useGroup'

/** A group's details, and leaving or archiving it. Open to every member. */
export function SettingsPage() {
  const { id = '' } = useParams()
  const { group, isAdmin, canChange } = useGroup(id)
  const account = useAccount()

  // Without it, an admin would look like anyone else.
  if (account.isLoadingError) {
    return (
      <ErrorState
        error={account.error}
        what="the settings"
        onRetry={() => void account.refetch()}
      />
    )
  }
  if (!group.data || !account.data) {
    return <Loading label="Loading the settings…" />
  }
  return (
    <div
      key={id}
      className="grid items-start grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 px-5 pt-7.5 pb-12 md:px-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <h2 className="sr-only">Settings</h2>
      <Section title="Details">
        {isAdmin && canChange ? (
          <EditDetails group={group.data} />
        ) : (
          <p>
            {canChange
              ? 'Only an admin can change the name and description.'
              : 'This group is archived, so nothing can change.'}
          </p>
        )}
        <div className="mt-8.5">
          <div className="border-b">
            <Facts>
              <Fact term="Currency">
                {currencyInWords(group.data.currency)}
              </Fact>
            </Facts>
          </div>
          <p className="mt-2 text-muted-foreground">
            Fixed when the group was created.
          </p>
        </div>
      </Section>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8.5">
        {isAdmin && (
          <Section title="History">
            <Link
              to={`/groups/${id}/activity`}
              className="flex min-h-19 pressable items-center gap-4 border-y py-2.5"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-[1.3] font-medium">
                  Activity
                </span>{' '}
                <span className="block text-muted-foreground">
                  Everything that has changed
                </span>
              </span>
              <ChevronRightIcon aria-hidden="true" className="size-5" />
            </Link>
          </Section>
        )}
        <LeaveGroup group={group.data} />
        {isAdmin && <ArchiveGroup group={group.data} />}
      </div>
    </div>
  )
}
