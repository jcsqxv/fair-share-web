import { useState } from 'react'
import { ClockIcon } from 'lucide-react'

import { momentInText } from '@/app/dates'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { Segmented } from '@/components/ui/segmented'
import { describeAdminError } from '@/groups/describeAdminError'
import { room } from '@/groups/room'
import { useGroup } from '@/groups/useGroup'
import { useUpdateGroup } from '@/groups/useManageGroup'
import { Hint } from '@/tour/Hint'
import { useGroupHint } from '@/tour/useNeedsTour'
import { useSeen } from '@/tour/useSeen'
import {
  useInviteLinks,
  useMakeLink,
  useTurnOffLink,
  type Duration,
  type InviteLink,
} from './useGroupInvites'

const durations = [
  { value: 'SIX_HOURS', label: '6 hours', name: '6-hour' },
  { value: 'ONE_DAY', label: '1 day', name: '1-day' },
  { value: 'SEVEN_DAYS', label: '7 days', name: '7-day' },
  { value: 'THIRTY_DAYS', label: '30 days', name: '30-day' },
] as const satisfies { value: Duration; label: string; name: string }[]

const durationOf = (value: Duration) =>
  durations.find((one) => one.value === value)!

/**
 * The links that let people into a group, for its admins. In an archived one
 * they can only be turned off.
 */
export function InvitePeople({ groupId }: { groupId: string }) {
  const { group, canChange } = useGroup(groupId)
  const places =
    group.data && room(group.data.activeMembers.length, group.data.memberLimit)
  const links = useInviteLinks(groupId)
  const [duration, setDuration] = useState<Duration>('SEVEN_DAYS')
  const tell = useTell()
  /** A link the browser wouldn't copy, to copy by hand. */
  const [byHand, setByHand] = useState<string>()
  const make = useMakeLink(groupId, () => tell('Link ready to copy'))
  const turnOff = useTurnOffLink(groupId, () =>
    // Its row goes, and the button with it.
    tell('That link has stopped working', { takesFocus: true }),
  )
  const chosen = links.data?.find((link) => link.duration === duration)
  const { name } = durationOf(duration)
  const error = make.error ?? turnOff.error

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setByHand(undefined)
      tell('Link copied')
    } catch {
      setByHand(url)
      tell('Couldn’t copy it. Copy the link yourself.')
    }
  }

  if (!canChange && !links.data?.length) return null
  if (canChange && places?.isFull) {
    return (
      <Section title="Invite people">
        <div className="mb-6.5 bg-muted px-4.5 py-4">
          <h3 className="text-lg leading-snug font-medium">
            This group is full
          </h3>
          <p className="mt-1">
            A group can have up to {places.limit} people. Remove someone to make
            room. Your invite links work again after that.
          </p>
        </div>
        <ApproveFirst groupId={groupId} />
      </Section>
    )
  }
  return (
    <Section title={canChange ? 'Invite people' : 'Invite links'}>
      {canChange && places?.isNear && (
        <p className="mb-1 font-bold">Room for {places.left} more</p>
      )}
      {canChange ? (
        <p className="mb-4">
          Make a link and send it to whoever you want in the group.
        </p>
      ) : (
        <p className="mb-4">
          Nobody can join an archived group. These links work again if it’s
          reopened, unless you turn them off.
        </p>
      )}
      {canChange && (
        <Segmented
          legend="How long should it work?"
          options={durations}
          value={duration}
          onValueChange={setDuration}
        />
      )}
      {error && (
        <Notice role="alert" tone="problem" className="mt-3.5 md:px-5">
          {describeAdminError(error)}
          <ErrorReference error={error} />
        </Notice>
      )}
      {links.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mt-3.5 md:px-5"
          action={
            <Button variant="outline" onClick={() => void links.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load the invite links.
          <ErrorReference error={links.error} />
        </Notice>
      )}
      {canChange && links.data && (
        <Button
          className="mt-3.5"
          // Not disabled while it's busy, as that would lose the focus.
          onClick={() => {
            if (chosen) void copy(chosen.url)
            else if (!make.isPending) {
              turnOff.reset()
              make.mutate(duration)
            }
          }}
        >
          {make.isPending
            ? 'Making the link…'
            : chosen
              ? `Copy the ${name} link`
              : `Make a ${name} link`}
        </Button>
      )}
      <div className="mt-3.5 mb-6.5">
        {byHand && (
          <>
            <p className="mb-2">The link, to copy yourself:</p>
            <p className="bg-muted px-4 py-3 break-all select-all">{byHand}</p>
          </>
        )}
      </div>
      {links.data && links.data.length > 0 && (
        <>
          <h3 className="mb-2.5 text-base font-normal text-muted-foreground">
            Working links
          </h3>
          <ul className="border-b">
            {links.data.map((link) => (
              <LinkRow
                key={link.duration}
                link={link}
                canCopy={canChange}
                isBusy={turnOff.isPending}
                onCopy={() => void copy(link.url)}
                onTurnOff={() => {
                  make.reset()
                  setByHand(undefined)
                  turnOff.mutate(link.duration)
                }}
              />
            ))}
          </ul>
        </>
      )}
      {canChange && <ApproveFirst groupId={groupId} />}
    </Section>
  )
}

type LinkRowProps = {
  link: InviteLink
  canCopy: boolean
  isBusy: boolean
  onCopy: () => void
  onTurnOff: () => void
}

function LinkRow({
  link: { duration, expiresAt, useCount },
  canCopy,
  isBusy,
  onCopy,
  onTurnOff,
}: LinkRowProps) {
  const { label, name } = durationOf(duration)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t py-2.5">
      <ClockIcon aria-hidden="true" className="size-6 shrink-0" />
      <div className="min-w-0 flex-[1_1_10rem]">
        <p className="text-lg leading-[1.3] font-medium">{label}</p>
        <p className="text-muted-foreground">
          Ends {momentInText(expiresAt)}.{' '}
          {useCount === 0
            ? 'Not used yet'
            : `Used ${useCount} ${useCount === 1 ? 'time' : 'times'}`}
        </p>
      </div>
      <div className="flex gap-1.5 max-md:basis-full max-md:pl-10">
        {canCopy && (
          <Button
            variant="outline"
            className="px-3.5"
            aria-label={`Copy the ${name} link`}
            onClick={onCopy}
          >
            Copy
          </Button>
        )}
        <ConfirmDialog
          trigger={
            <Button
              variant="destructive"
              className="px-3.5"
              aria-label={`Turn off the ${name} link`}
              disabled={isBusy}
            >
              Turn off
            </Button>
          }
          title={`Turn off the ${name} link?`}
          description="It stops working straight away, for everyone you sent it to, and can’t be brought back. You can make a new one, with a different address."
          confirmLabel="Turn off"
          dismissLabel="Keep it on"
          destructive
          onConfirm={onTurnOff}
        />
      </div>
    </li>
  )
}

function ApproveFirst({ groupId }: { groupId: string }) {
  const { group } = useGroup(groupId)
  const change = useUpdateGroup(groupId)
  const { joinApprovalRequired } =
    (change.isPending ? change.variables : group.data) ?? {}
  const isOn = joinApprovalRequired ?? false
  const { see } = useSeen()
  // It's about turning this off.
  const hint = useGroupHint(groupId, 'hint-approve-people', isOn)
  return (
    <div className="mt-3.5">
      <Checkbox
        label="Approve people before they join"
        description={
          isOn
            ? 'You let each person in'
            : 'Anyone with a working link joins straight away'
        }
        checked={isOn}
        onChange={(event) => {
          see('hint-approve-people')
          if (!change.isPending)
            change.mutate({ joinApprovalRequired: event.target.checked })
        }}
      />
      {hint && <Hint name="hint-approve-people" className="mt-2" />}
      {change.error && (
        <Notice role="alert" tone="problem" className="mt-3 md:px-5">
          {describeAdminError(change.error)}
          <ErrorReference error={change.error} />
        </Notice>
      )}
    </div>
  )
}
