import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { timeAgo } from '@/app/dates'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useMembers } from '@/groups/useMembers'
import { WhatsAppLink } from '@/phone/PhoneLinks'

type SendToProps = { groupId: string; userId: string; name: string }

/**
 * Where someone gets paid, for whoever is about to pay them. Nothing when the
 * API won't say, which it does only while the person owes and they are owed.
 */
export function SendTo({ groupId, userId, name }: SendToProps) {
  const details = useQuery({
    queryKey: ['groups', groupId, 'payment-details', userId],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/members/{userId}/payment-details', {
          params: { path: { groupId, userId } },
        }),
      ),
    // An old number could send the money to someone else, so it's asked for
    // each time, and forgotten once the page closes.
    staleTime: 0,
    gcTime: 0,
  })
  const { members } = useMembers(groupId)
  const phone = members.data?.find((one) => one.userId === userId)?.phoneNumber

  const { data, error } = details
  if (error instanceof ApiError && error.code === 'ACCESS_DENIED') return null
  return (
    <section aria-labelledby="send-to">
      <h2 id="send-to" className="mb-3 text-[min(1.625rem,9vw)] text-ink">
        Send it to
      </h2>
      {data ? (
        data.length > 0 ? (
          <ul className="border-b">
            {data.map((one) => (
              <Detail key={one.id} detail={one} name={name} />
            ))}
          </ul>
        ) : (
          <>
            <p>{name} hasn’t added where to send it. Ask them first.</p>
            {phone && (
              <div className="mt-3">
                <WhatsAppLink number={phone} />
              </div>
            )}
          </>
        )
      ) : error ? (
        <Notice
          role="alert"
          tone="problem"
          className="md:px-5"
          action={
            <Button
              // Without this it would submit the form around it.
              type="button"
              variant="outline"
              onClick={() => void details.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load where to send it. You can still record a payment.
          <ErrorReference error={error} />
        </Notice>
      ) : (
        <>
          <p role="status" className="sr-only">
            Loading where to send it…
          </p>
          <div aria-hidden="true" className="h-22 animate-waiting bg-settled" />
        </>
      )}
    </section>
  )
}

type DetailProps = {
  detail: components['schemas']['PaymentDetailDTO']
  name: string
}

function Detail({ detail, name }: DetailProps) {
  const { service, number, accountName, changedAt, changedRecently } = detail
  const tell = useTell()

  async function copy() {
    try {
      // Some apps count the spaces, and cut off the end.
      await navigator.clipboard.writeText(number.replace(/[ -]/g, ''))
      tell('Number copied')
    } catch {
      tell('Couldn’t copy it. Copy the number yourself.')
    }
  }

  return (
    <li className="border-t py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <p className="min-w-0 flex-[1_1_10rem] wrap-anywhere">
          <span className="block text-lg leading-[1.3] font-medium">
            {service}
          </span>{' '}
          <span className="block text-2xl leading-[1.3] font-bold tracking-[-0.02em] select-all">
            {number}
          </span>{' '}
          <span className="block text-muted-foreground">{accountName}</span>
        </p>
        <Button
          type="button"
          variant="outline"
          className="px-3.5"
          aria-label={`Copy number, ${service}`}
          onClick={() => void copy()}
        >
          Copy number
        </Button>
      </div>
      {changedRecently && (
        <p className="mt-3 block-waiting px-4.5 py-3.5 leading-snug font-medium">
          Changed {timeAgo(changedAt)}. Check with {name} before you send
          anything.
        </p>
      )}
    </li>
  )
}
