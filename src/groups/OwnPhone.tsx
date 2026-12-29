import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { describeFailure } from '@/api/describeFailure'
import type { components } from '@/api/schema'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Notice } from '@/components/ui/notice'
import { formatPhone } from '@/phone/phoneNumber'
import { useMembers, useShowPhone } from './useMembers'

const all = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/** More than this many are counted rather than named. */
const MOST_NAMES = 3

type OwnPhoneProps = { group: components['schemas']['GroupDetailDTO'] }

/** Whether the person's phone number shows in a group, for them to choose. */
export function OwnPhone({ group }: OwnPhoneProps) {
  const number = useAccount().data?.phoneNumber
  const { you, nameOf } = usePeople(group.id)
  const { members } = useMembers(group.id)
  const show = useShowPhone(group.id, you)

  const failure = show.error && (
    <Notice role="alert" tone="problem" className="mt-3 md:px-5">
      {describeFailure(show.error)}
      <ErrorReference error={show.error} />
    </Notice>
  )
  if (!number) {
    return (
      <>
        <p>
          <Link
            to="/account/profile"
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2"
          >
            Add a phone number to show it in this group
          </Link>
        </p>
        {failure}
      </>
    )
  }
  if (members.isLoadingError) {
    return (
      <Notice
        role="alert"
        tone="problem"
        className="md:px-5"
        action={
          <Button variant="outline" onClick={() => void members.refetch()}>
            Try again
          </Button>
        }
      >
        Couldn’t load whether your phone number shows here.
        <ErrorReference error={members.error} />
      </Notice>
    )
  }
  const own = members.data?.find(({ userId }) => userId === you)
  if (!own) return <p role="status">Loading…</p>

  const isShown = show.isPending
    ? show.variables
    : own.phoneNumberShown === true
  const others = group.activeMembers.filter(({ userId }) => userId !== you)
  const who =
    others.length > MOST_NAMES
      ? `The other ${others.length} members`
      : all.format(
          others.map(({ userId, displayName }) => nameOf(userId, displayName)),
        )
  return (
    <>
      <Checkbox
        label="Show my phone number in this group"
        description={`${formatPhone(number)}. ${
          who
            ? `${who} ${isShown ? 'can' : 'could then'} call you or message you on WhatsApp.`
            : 'Nobody else is in this group yet.'
        }`}
        checked={isShown}
        onChange={(event) => {
          if (!show.isPending) show.mutate(event.target.checked)
        }}
      />
      {failure}
    </>
  )
}
