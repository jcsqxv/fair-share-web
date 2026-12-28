import { useId, useRef, useState } from 'react'

import { ChosenPhoto } from '@/components/ChosenPhoto'
import { PhotoButton } from '@/components/PhotoButton'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type PayProofProps = {
  /** Who uses it to find the payment. */
  name: string
  reference: string
  onReferenceChange: (reference: string) => void
  photo: File | undefined
  onPhotoChange: (photo: File | undefined) => void
  error: string | undefined
}

/** A reference or a photo. The API takes one of them, not both. */
export function PayProof({
  name,
  reference,
  onReferenceChange,
  photo,
  onPhotoChange,
  error,
}: PayProofProps) {
  const id = useId()
  const [refused, setRefused] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const problem = refused || error
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={problem ? 'block-problem p-5' : undefined}
    >
      <h2 id={`${id}-title`} className="text-[min(1.625rem,9vw)] text-ink">
        Proof
      </h2>
      <p className="mt-2 mb-3 text-ink">
        Add a reference or a photo, not both. {name} uses it to find your
        payment.
      </p>
      <Field label="Reference, like a MoMo ID" className="text-ink">
        {(control) => (
          <Input
            {...control}
            value={reference}
            onChange={(event) => onReferenceChange(event.target.value)}
            autoComplete="off"
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${id}-problem` : undefined}
            // The whole part is red already.
            className="aria-invalid:border-input! aria-invalid:bg-muted! aria-invalid:shadow-none!"
          />
        )}
      </Field>
      <div className="mt-5 flex min-h-12 flex-wrap items-center justify-between gap-3 text-ink">
        <h3 className="text-[min(1.625rem,9vw)]">Or a photo</h3>
        <PhotoButton
          ref={input}
          label={photo ? 'Replace the photo' : 'Add a photo'}
          onChoose={(chosen) => {
            setRefused('')
            onPhotoChange(chosen)
          }}
          onRefuse={setRefused}
        >
          {photo ? 'Replace' : 'Add'}
        </PhotoButton>
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="mt-2 font-medium">
          {problem}
        </p>
      )}
      {photo ? (
        <div className="mt-1">
          <ChosenPhoto
            photo={photo}
            onRemove={() => {
              setRefused('')
              onPhotoChange(undefined)
              input.current?.focus()
            }}
            onRefuse={(reason) => {
              setRefused(reason)
              onPhotoChange(undefined)
            }}
          />
        </div>
      ) : (
        <p className="mt-2 text-muted-foreground">
          A screenshot of the transfer works well.
        </p>
      )}
    </section>
  )
}
