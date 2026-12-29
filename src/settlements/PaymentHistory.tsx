import { useId } from 'react'

import type { components } from '@/api/schema'
import { dateInText, nameMoment } from '@/app/dates'
import { usePeople } from '@/balances/usePeople'
import { PhotoViewer } from '@/components/PhotoViewer'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'

type Payment = components['schemas']['SettlementDTO']
type Step = components['schemas']['SettlementHistoryDTO']

type PaymentHistoryProps = {
  payment: Payment
  /** Such as "Kofi’s payment". */
  name: string
  /** Loads the payment again, with new links to its photos. */
  onReload: () => Promise<Payment | undefined>
  /** Of its heading. */
  level: 2 | 3
}

/**
 * Every proof and reason of a payment, once there is more than the first
 * proof. What the page already shows large isn't repeated.
 */
export function PaymentHistory({
  payment,
  name,
  onReload,
  level,
}: PaymentHistoryProps) {
  const id = useId()
  const { you, shapes, nameOf } = usePeople(payment.groupId)
  const steps = payment.history ?? []
  if (steps.length < 2) return null
  const Heading = level === 2 ? 'h2' : 'h3'
  const last = (type: Step['type']) =>
    steps.findLastIndex((step) => step.type === type)
  const [latestProof, latestReason] = [last('PROOF'), last('DISPUTE')]
  const firstProof = steps.findIndex(({ type }) => type === 'PROOF')
  return (
    <section aria-labelledby={id} className="mt-9">
      <Heading id={id} className="mb-3 text-2xl leading-tight">
        What happened
      </Heading>
      <ol className="border-b">
        {steps.map((step, index) => {
          const isYou = step.person.id === you
          const who = isYou
            ? 'You'
            : nameOf(step.person.id, step.person.displayName)
          const isShown =
            index === latestProof ||
            (index === latestReason && payment.status === 'DISPUTED')
          return (
            <li key={index} className="flex gap-4 border-t py-3">
              <Avatar
                shape={shapes.get(step.person.id)}
                tone={
                  step.type === 'DISPUTE' ? 'problem' : isYou ? 'you' : 'other'
                }
                className="size-11"
              />
              <div className="min-w-0 flex-1 wrap-anywhere">
                <p className="text-lg leading-[1.3] font-medium">
                  {step.type === 'DISPUTE'
                    ? `${who} said it didn’t arrive`
                    : `${who} sent ${index === firstProof ? 'proof' : 'new proof'}`}
                </p>
                <p className="text-muted-foreground">{nameMoment(step.at)}</p>
                {!isShown &&
                  (step.type === 'DISPUTE' ? (
                    step.disputeReason && (
                      <p className="mt-1.5 whitespace-pre-line">
                        “{step.disputeReason}”
                      </p>
                    )
                  ) : (
                    <EarlierProof
                      step={step}
                      title={`Earlier proof of ${name}`}
                      onExpired={async () =>
                        (await onReload())?.history?.[index]?.proofImageUrl
                      }
                    />
                  ))}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

type EarlierProofProps = {
  step: Step
  title: string
  onExpired: () => Promise<string | null | undefined>
}

function EarlierProof({ step, title, onExpired }: EarlierProofProps) {
  const { proofImageUrl: url, proofReference, settledAt, note } = step
  return (
    <>
      {proofReference && (
        <p className="mt-1.5">
          Reference: <span className="font-medium">{proofReference}</span>
        </p>
      )}
      {settledAt && <p>Paid {dateInText(settledAt)}</p>}
      {note && <p className="whitespace-pre-line">Note: {note}</p>}
      {url && (
        <PhotoViewer
          title={title}
          url={url}
          onExpired={onExpired}
          trigger={
            <Button variant="outline" className="mt-2.5">
              Open the photo
            </Button>
          }
        />
      )}
    </>
  )
}
