import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
} from 'react'
import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { nameDate, today } from '@/app/dates'
import { ErrorReference } from '@/components/ErrorReference'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { FormRow } from '@/components/FormRow'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { Textarea } from '@/components/ui/textarea'
import { BlockAmount } from '@/money/BlockAmount'
import { parseAmount, shownAmount, toAmountText } from '@/money/money'
import { PayAmount } from './PayAmount'
import { PayProof } from './PayProof'
import { describePayError } from './payError'
import type { Payee } from './usePayee'

type Schemas = components['schemas']

const LONGEST = { reference: 200, note: 500 }

type PayFormProps = {
  to: Payee
  currency: string
  shape: Shape | undefined
  /** The payment that didn't arrive, when this is new proof of it. */
  again?: Schemas['SettlementDTO']
  /** What was typed for another payment to them, to start with. */
  typed?: TypedPayment | undefined
  isSaving: boolean
  error: Error | null
  /** Where to look at what was recorded before, when `error` is about that. */
  recorded: string
  /** Set once it's saved, so that leaving then isn't asked about. */
  saved: RefObject<boolean>
  onSave: (body: Schemas['SettlementRequest'], photo: File | undefined) => void
  /** Where to send the money, above the proof. */
  sendTo?: ReactNode
  /** Says that `again` is more than is owed by now, and what to do then. */
  renderTooMuch?: (maximum: number, typed: TypedPayment) => ReactNode
}

/** What still holds for another payment to the same person. */
export type TypedPayment = { reference: string; date: string; note: string }

export function PayForm({
  to: { userId, name, planned, most },
  currency,
  shape,
  again,
  typed,
  isSaving,
  error,
  recorded,
  saved,
  onSave,
  sendTo,
  renderTooMuch,
}: PayFormProps) {
  const [start] = useState(() => ({
    amount: toAmountText(
      again?.amount ?? Math.min(planned || most, most),
      currency,
    ),
    reference: '',
    photo: undefined as File | undefined,
    date: again?.settledAt ?? today(),
    note: again?.note ?? '',
  }))
  const [draft, setDraft] = useState({ ...start, ...typed })
  const isChanged =
    draft.amount.trim() !== start.amount ||
    draft.reference.trim() !== '' ||
    draft.photo !== undefined ||
    draft.date !== start.date ||
    draft.note.trim() !== start.note.trim()
  /** Which try the problems belong to. Before the first there are none. */
  const [tries, setTries] = useState(0)
  /** Changing a field takes away what the API said about it. */
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set())
  const change = (changes: Partial<typeof draft>) => {
    setDraft((before) => ({ ...before, ...changes }))
    setChanged((before) => new Set([...before, ...Object.keys(changes)]))
  }

  const money = (amount: number) => shownAmount(amount, currency)
  const failure = describePayError(error, name)
  const isTooMuch = again !== undefined && failure.maximum !== undefined
  const maximum = again || changed.has('amount') ? undefined : failure.maximum
  const { minorUnits = 0, error: unreadable } = parseAmount(
    draft.amount,
    currency,
  )
  const reference = draft.reference.trim()
  const note = draft.note.trim()
  const isOver = !again && minorUnits > most
  const found = {
    amount:
      unreadable ??
      (isOver
        ? `That’s more than you ${most === planned ? 'owe' : 'can pay'} ${name}${most === planned ? '' : ' now'}, ${money(most)}`
        : undefined),
    proof:
      reference && draft.photo
        ? 'Use the reference or the photo, not both'
        : !reference && !draft.photo
          ? 'Add a reference or a photo'
          : reference.length > LONGEST.reference
            ? `Use at most ${LONGEST.reference} characters`
            : undefined,
    date: draft.date > today() ? 'Choose today or an earlier day' : undefined,
    note:
      note.length > LONGEST.note
        ? `Use at most ${LONGEST.note} characters`
        : undefined,
  }
  const isWrong = Object.values(found).some(Boolean)
  const mine: Partial<typeof found> = tries > 0 ? found : {}
  const wrong = {
    amount:
      (maximum === undefined
        ? undefined
        : `The most you can pay ${name} now is ${money(maximum)}`) ??
      mine.amount ??
      (changed.has('amount') ? undefined : failure.fields.amount),
    proof:
      mine.proof ??
      (changed.has('reference') || changed.has('photo')
        ? undefined
        : failure.fields.proofReference),
    date:
      mine.date ?? (changed.has('date') ? undefined : failure.fields.settledAt),
    note: mine.note ?? (changed.has('note') ? undefined : failure.fields.note),
  }
  const offer = maximum ?? (wrong.amount && isOver ? most : undefined)

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    // The message, when no field is to blame.
    form.current
      ?.querySelector<HTMLElement>('[aria-invalid], [role=alert][tabindex]')
      ?.focus()
  }, [tries, error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isSaving) return
    setTries(tries + 1)
    if (isWrong) return
    setChanged(new Set())
    onSave(
      {
        recipientId: userId,
        amount: minorUnits,
        // Without a date the API takes its own day, which can be another one.
        settledAt: draft.date || today(),
        note: note || null,
        proofReference: reference || null,
      },
      draft.photo,
    )
  }

  const saveLabel = again ? 'Send new proof' : 'Record payment'
  return (
    <form
      ref={form}
      // Our own checks explain more than the browser's.
      noValidate
      onSubmit={submit}
      className="wrap-anywhere"
    >
      <AskBeforeLeaving isChanged={isChanged} saved={saved} />
      {again ? (
        <div className="block-other px-5 pt-6 pb-6.5 md:px-10">
          <p className="mb-4 font-medium">You paid {name}</p>
          <BlockAmount
            isShown
            minorUnits={again.amount}
            currency={currency}
            isExact
            size="payment"
          />
          <p className="mt-4">
            This is new proof of the same payment, so the amount stays.
          </p>
        </div>
      ) : (
        <PayAmount
          label={`You paid ${name}`}
          value={draft.amount}
          onValueChange={(amount) => change({ amount })}
          currency={currency}
          help={
            most === planned
              ? `You owe ${name} ${money(planned)}`
              : planned > 0 && planned < most
                ? `You owe ${name} ${money(planned)}, and can pay up to ${money(most)}`
                : `You can pay ${name} up to ${money(most)}`
          }
          error={wrong.amount}
          offer={offer || undefined}
          onOffer={(amount) =>
            change({ amount: toAmountText(amount, currency) })
          }
        />
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-9 px-5 pt-7.5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:px-10 md:pb-12">
        <div className="flex min-w-0 flex-col gap-6.5">
          {failure.general && (
            <Notice
              role="alert"
              tabIndex={-1}
              tone="problem"
              className="outline-none md:px-5"
              action={
                failure.isRecorded ? (
                  <Button asChild variant="outline">
                    <Link to={recorded}>See the payment</Link>
                  </Button>
                ) : (
                  failure.canRetry && (
                    <Button type="submit" variant="outline" disabled={isSaving}>
                      Try again
                    </Button>
                  )
                )
              }
            >
              {failure.general}
              <ErrorReference error={error} />
            </Notice>
          )}
          {isTooMuch &&
            renderTooMuch?.(failure.maximum ?? 0, {
              reference,
              date: draft.date,
              note,
            })}
          {again && !isTooMuch && (
            <Notice tone="problem" className="md:px-5">
              {name} says this payment didn’t arrive
              {again.disputeReason ? (
                <>
                  :
                  <span className="mt-1 block font-medium wrap-anywhere whitespace-pre-line">
                    “{again.disputeReason}”
                  </span>
                </>
              ) : (
                '.'
              )}
            </Notice>
          )}
          <p className="text-md">
            {again
              ? `Send something ${name} can find the payment by. If the money came back to you, pay ${name} again first.`
              : 'Send the money yourself, then record it here. FairShare doesn’t move money.'}
          </p>
          {sendTo}
          <PayProof
            name={name}
            reference={draft.reference}
            onReferenceChange={(typed) => change({ reference: typed })}
            photo={draft.photo}
            onPhotoChange={(photo) => change({ photo })}
            error={wrong.proof}
          />
          <div>
            <FormRow
              label="Paid on"
              value={nameDate(draft.date || today())}
              hasProblem={Boolean(wrong.date)}
            >
              <Field label="Date" error={wrong.date}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    max={today()}
                    value={draft.date}
                    onChange={(event) => change({ date: event.target.value })}
                  />
                )}
              </Field>
            </FormRow>
            <FormRow
              label="Note"
              value={note || 'None'}
              hasProblem={Boolean(wrong.note)}
            >
              <Field
                label={`Anything ${name} should know`}
                optional
                error={wrong.note}
              >
                {(control) => (
                  <Textarea
                    {...control}
                    rows={2}
                    value={draft.note}
                    onChange={(event) => change({ note: event.target.value })}
                  />
                )}
              </Field>
            </FormRow>
          </div>
        </div>
        <NextStep
          name={name}
          shape={shape}
          saveLabel={saveLabel}
          isSaving={isSaving}
        />
      </div>
    </form>
  )
}

type NextStepProps = {
  name: string
  shape: Shape | undefined
  saveLabel: string
  isSaving: boolean
}

/** What recording it does, with the button, which a phone has at the bottom. */
function NextStep({ name, shape, saveLabel, isSaving }: NextStepProps) {
  return (
    <section
      aria-labelledby="next-step"
      className="max-md:contents md:sticky md:top-24 md:flex md:min-h-110 md:flex-col md:overflow-hidden md:p-6 md:block-waiting"
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className="absolute bottom-0 left-1/2 w-full max-w-90 -translate-x-1/2 fill-waiting-shape max-md:hidden"
        />
      )}
      <div className="relative max-md:min-h-50 max-md:overflow-hidden max-md:p-6 max-md:block-waiting">
        {shape && (
          <ShapeArt
            shape={shape}
            className="absolute right-0 bottom-0 size-37 fill-waiting-shape md:hidden"
          />
        )}
        <h2
          id="next-step"
          className="relative text-[min(1.1875rem,8.5vw)] font-medium tracking-normal"
        >
          What happens next
        </h2>
        <p className="relative mt-3 leading-snug">
          {name} checks that it arrived. Your balance changes when {name} says
          yes.
        </p>
      </div>
      <div className="max-md:sticky max-md:bottom-0 max-md:z-5 max-md:-mx-5 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-3.5 max-md:border-t-3 max-md:border-ink max-md:bg-background max-md:px-5 max-md:py-3 md:contents">
        <p
          aria-hidden="true"
          className="min-w-0 flex-[1_1_7rem] leading-tight md:hidden"
        >
          {name} checks it before it counts
        </p>
        <Button
          type="submit"
          disabled={isSaving}
          className="relative min-h-14 md:mt-5 md:w-full"
        >
          {isSaving ? 'Saving…' : saveLabel}
        </Button>
      </div>
    </section>
  )
}
