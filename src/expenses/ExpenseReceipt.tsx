import type { components } from '@/api/schema'
import { PhotoViewer } from '@/components/PhotoViewer'
import { Section } from '@/components/Section'
import { SignedPhoto } from '@/components/SignedPhoto'
import { PhotoControls } from './PhotoControls'

type Expense = components['schemas']['ExpenseDetailDTO']

type ExpenseReceiptProps = {
  expense: Expense
  canChange: boolean
  /** Loads the expense again, with new links. */
  onReload: () => Promise<Expense | undefined>
}

export function ExpenseReceipt({
  expense,
  canChange,
  onReload,
}: ExpenseReceiptProps) {
  const { groupId, id: expenseId, title, receiptUrl } = expense
  const name = `Receipt for ${title}`
  const renew = async () => (await onReload())?.receiptUrl
  return (
    <Section title="Receipt">
      <div className="flex flex-col items-start gap-3.5">
        {receiptUrl ? (
          <div className="aspect-4/3 w-full max-w-110 bg-muted">
            <SignedPhoto
              url={receiptUrl}
              alt={name}
              onExpired={renew}
              className="size-full object-cover"
              wrap={(photo) => (
                <PhotoViewer
                  title={name}
                  url={receiptUrl}
                  onExpired={renew}
                  trigger={
                    <button
                      type="button"
                      aria-label={`${name}, open at full size`}
                      className="block size-full cursor-zoom-in"
                    >
                      {photo}
                    </button>
                  }
                />
              )}
            />
          </div>
        ) : (
          <div className="w-full max-w-110 border-3 border-dashed border-placeholder p-4.5">
            <p className="text-[1.375rem] leading-tight font-extrabold tracking-tight">
              No receipt
            </p>
            <p className="mt-1.5">
              {canChange
                ? 'It’s optional. Use a JPEG, PNG or WebP photo of up to 5 MB.'
                : 'The person who added this, anyone who paid, or an admin can add one.'}
            </p>
          </div>
        )}
        <PhotoControls
          of={{ groupId, expenseId }}
          hasPhoto={Boolean(receiptUrl)}
          canChange={canChange}
          addLabel="Add a receipt"
          what="the receipt"
          onReload={() => void onReload()}
        />
      </div>
    </Section>
  )
}
