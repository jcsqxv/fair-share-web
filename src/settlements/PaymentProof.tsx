import type { components } from '@/api/schema'
import { PhotoViewer } from '@/components/PhotoViewer'
import { SignedPhoto } from '@/components/SignedPhoto'

type Payment = components['schemas']['SettlementDTO']

type PaymentProofProps = {
  payment: Payment
  /** What the photo is, for whoever can't see it. */
  name: string
  /** Loads the payment again, with a new link. */
  onReload: () => Promise<Payment | undefined>
}

/** What the payer gave to find the payment by: a photo or a reference. */
export function PaymentProof({ payment, name, onReload }: PaymentProofProps) {
  const { proofImageUrl: url, proofReference: reference } = payment
  const renew = async () => (await onReload())?.proofImageUrl
  return (
    <section
      aria-label="Proof"
      className="grid min-h-75 place-items-center bg-muted p-6 md:self-start md:min-h-120"
    >
      {url ? (
        <SignedPhoto
          url={url}
          alt={name}
          onExpired={renew}
          className="max-h-100 w-full object-contain"
          wrap={(photo) => (
            <PhotoViewer
              title={name}
              url={url}
              onExpired={renew}
              trigger={
                <button
                  type="button"
                  aria-label={`${name}, open at full size`}
                  className="w-65 max-w-full cursor-zoom-in"
                >
                  {photo}
                </button>
              }
            />
          )}
        />
      ) : (
        // White in the dark too, like the paper it stands for.
        <div className="w-65 max-w-full bg-white p-6 text-[#17171c]">
          <p>Reference</p>
          <p
            className={`mt-2 leading-tight wrap-anywhere ${(reference?.length ?? 0) > 40 ? 'font-medium' : 'text-[min(1.625rem,9vw)] font-black tracking-[-0.03em]'}`}
          >
            {reference ?? 'None'}
          </p>
        </div>
      )}
    </section>
  )
}
