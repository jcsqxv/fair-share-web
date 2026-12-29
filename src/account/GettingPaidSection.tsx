import { useEffect, useRef, useState } from 'react'

import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Loading } from '@/components/Loading'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { PaymentDetailForm } from './PaymentDetailForm'
import {
  MOST_DETAILS,
  useOwnPaymentDetails,
  type PaymentDetail,
} from './usePaymentDetails'

type GettingPaidSectionProps = { title: string; className?: string }

/** Where the person gets paid: the list, or the form in its place. */
export function GettingPaidSection(props: GettingPaidSectionProps) {
  const details = useOwnPaymentDetails()
  const tell = useTell()
  /** What is in the form. "new" for one to add. */
  const [open, setOpen] = useState<PaymentDetail | 'new'>()
  const edited = open === 'new' ? undefined : open

  // The button that was pressed is gone, so the keyboard goes on from the top.
  const title = useRef<HTMLHeadingElement>(null)
  const isFirst = useRef(true)
  useEffect(() => {
    if (isFirst.current) isFirst.current = false
    else title.current?.focus()
  }, [open])

  if (open) {
    return (
      <Section
        className={props.className}
        titleRef={title}
        title={edited ? `Edit ${edited.service}` : 'Add where you get paid'}
      >
        <PaymentDetailForm
          detail={edited}
          onDone={(outcome) => {
            setOpen(undefined)
            if (outcome) tell(outcome)
          }}
        />
      </Section>
    )
  }
  const count = details.data?.length ?? 0
  return (
    <Section {...props} titleRef={title}>
      <p className="mb-4 max-w-[60ch] text-pretty">
        So people know where to send what they owe you. FairShare never uses it
        to move money.
      </p>
      {details.isLoadingError ? (
        <Notice
          role="alert"
          tone="problem"
          className="md:px-5"
          action={
            <Button variant="outline" onClick={() => void details.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load where you get paid.
          <ErrorReference error={details.error} />
        </Notice>
      ) : !details.data ? (
        <div className="-mx-5 md:-mx-10">
          <Loading label="Loading where you get paid…" />
        </div>
      ) : (
        <>
          <ul className="border-b empty:hidden">
            {details.data.map((one) => (
              <li
                key={one.id}
                className="flex items-center gap-x-4 border-t py-2.5"
              >
                <p className="min-w-0 flex-1 wrap-anywhere">
                  <span className="block text-lg leading-[1.3] font-medium">
                    {one.service}
                  </span>{' '}
                  <span className="block text-muted-foreground">
                    {one.number}
                  </span>{' '}
                  <span className="block text-muted-foreground">
                    {one.accountName}
                  </span>
                </p>
                <Button
                  variant="outline"
                  className="px-3.5"
                  aria-label={`Edit ${one.service}, ${one.number}`}
                  onClick={() => setOpen(one)}
                >
                  Edit
                </Button>
              </li>
            ))}
          </ul>
          {count < MOST_DETAILS ? (
            <Button
              variant="outline"
              className={count > 0 ? 'mt-5' : undefined}
              onClick={() => setOpen('new')}
            >
              {count > 0 ? 'Add another' : 'Add where you get paid'}
            </Button>
          ) : (
            <p className="mt-5">
              You have {count}, which is the most. Remove one to add another.
            </p>
          )}
        </>
      )}
      <p className="mt-6.5 text-pretty text-muted-foreground">
        Only people who owe you see this, when they pay you. If your MoMo number
        is also your phone number, they see that number too.
      </p>
    </Section>
  )
}
