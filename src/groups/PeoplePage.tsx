import { useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { useBalances } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { Section } from '@/components/Section'
import { InvitePeople } from '@/invites/InvitePeople'
import { RequestsToJoin } from '@/invites/RequestsToJoin'
import { useReadByOpening } from '@/notifications/kinds'
import { MemberList } from './MemberList'
import { useGroup } from './useGroup'

const anyOf = new Intl.ListFormat('en-GB', { type: 'disjunction' })

/** Who is in a group, who wants to be, and the links that let people in. */
export function PeoplePage() {
  const { id = '' } = useParams()
  const { group, isAdmin, canChange } = useGroup(id)
  const account = useAccount()
  const { nameOf } = usePeople(id)
  // For the list below. Asked for here, it doesn't wait for the group.
  useBalances(id)
  useReadByOpening(id, 'people', Boolean(group.data && account.data))

  // Without it, nobody would be "You", and an admin would look like a member.
  if (account.isLoadingError) {
    return (
      <ErrorState
        isInside
        error={account.error}
        what="the people"
        onRetry={() => void account.refetch()}
      />
    )
  }
  if (!group.data || !account.data) {
    return <Loading label="Loading the people…" />
  }
  const admins = group.data.activeMembers.filter(({ role }) => role === 'ADMIN')
  return (
    <div key={id} className="px-5 pt-7.5 pb-12 md:px-10">
      <h2 className="sr-only">People</h2>
      {isAdmin && <RequestsToJoin groupId={id} />}
      <div className="grid items-start grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 @5xl/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <MemberList group={group.data} />
        {isAdmin ? (
          // Room around it, or scrolling would cut off the focus rings.
          <div className="[scrollbar-width:thin] @5xl/page:sticky @5xl/page:top-29 @5xl/page:-m-2 @5xl/page:max-h-[calc(100svh-8.25rem)] @5xl/page:overflow-y-auto @5xl/page:p-2">
            <InvitePeople groupId={id} />
          </div>
        ) : (
          canChange && (
            <Section title="Invite people">
              <p>
                Only admins can invite people. Ask{' '}
                {anyOf.format(
                  admins
                    .slice(0, 3)
                    .map((one) => nameOf(one.userId, one.displayName)),
                )}
                .
              </p>
            </Section>
          )
        )}
      </div>
    </div>
  )
}
