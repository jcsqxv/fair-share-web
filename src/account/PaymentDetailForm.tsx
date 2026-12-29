import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { Segmented } from '@/components/ui/segmented'
import {
  MOST_DETAILS,
  useRemovePaymentDetail,
  useSavePaymentDetail,
  type PaymentDetail,
} from './usePaymentDetails'

type Kind = PaymentDetail['kind']

const kinds = [
  { value: 'MOBILE_MONEY', label: 'Mobile money' },
  { value: 'BANK_ACCOUNT', label: 'Bank account' },
] as const

const words = {
  MOBILE_MONEY: {
    service: 'Service, like MTN MoMo',
    noService: 'Enter the service',
    number: 'Number',
    notACard: 'The phone number of the wallet, never a card number.',
    compare: 'phone',
  },
  BANK_ACCOUNT: {
    service: 'Bank, like Ecobank',
    noService: 'Enter the bank',
    number: 'Account number',
    notACard: 'The number of the account, never a card number.',
    compare: 'bank',
  },
} satisfies Record<Kind, object>

const fields = ['service', 'number', 'accountName'] as const
const LONGEST = { service: 40, number: 34, accountName: 80 }

type PaymentDetailFormProps = {
  /** The one to change, or nothing to add one. */
  detail: PaymentDetail | undefined
  /** With what came of it, or nothing when the person went back. */
  onDone: (outcome?: string) => void
}

export function PaymentDetailForm({ detail, onDone }: PaymentDetailFormProps) {
  const [start] = useState({
    kind: detail?.kind ?? ('MOBILE_MONEY' as Kind),
    service: detail?.service ?? '',
    number: detail?.number ?? '',
    accountName: detail?.accountName ?? '',
  })
  const [draft, setDraft] = useState(start)
  // From the first try on, the messages keep up with what is typed.
  const [tries, setTries] = useState(0)
  const [isAsking, setAsking] = useState(false)
  const typed = {
    kind: draft.kind,
    service: draft.service.trim(),
    number: draft.number.trim(),
    accountName: draft.accountName.trim(),
  }
  const save = useSavePaymentDetail(detail?.id, () =>
    onDone(`${typed.service} ${detail ? 'saved' : 'added'}`),
  )
  const remove = useRemovePaymentDetail(detail?.id, () =>
    onDone(`${start.service} removed`),
  )
  const isBusy = save.isPending || remove.isPending
  const isChanged =
    draft.kind !== start.kind ||
    fields.some((field) => typed[field] !== start[field])

  const label = words[draft.kind]
  const tooLong = (field: (typeof fields)[number]) =>
    typed[field].length > LONGEST[field]
      ? `Use at most ${LONGEST[field]} characters`
      : undefined
  const problems = {
    service: typed.service ? tooLong('service') : label.noService,
    number: !typed.number
      ? 'Enter the number'
      : /^[A-Za-z\d +-]*$/.test(typed.number)
        ? tooLong('number')
        : 'Use only letters, digits, spaces, hyphens and +',
    accountName: typed.accountName
      ? tooLong('accountName')
      : 'Enter the name on the account',
  }
  const error = save.error ?? remove.error
  const isInvalid =
    error instanceof ApiError && error.code === 'VALIDATION_ERROR'
  const refused = formErrors(isInvalid ? error : null, fields)
  const general = isInvalid
    ? refused.general.join(' ')
    : error && describeError(error)
  const wrong = (field: (typeof fields)[number]) =>
    (tries > 0 && problems[field]) || refused.fields[field]

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [tries, save.error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isBusy) return
    remove.reset()
    save.reset()
    setTries(tries + 1)
    if (Object.values(problems).some(Boolean)) return
    save.mutate(typed)
  }

  const input = (field: (typeof fields)[number]) => ({
    value: draft[field],
    onChange: ({ target }: { target: HTMLInputElement }) =>
      setDraft({ ...draft, [field]: target.value }),
  })
  return (
    <form
      ref={form}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5.5"
    >
      <AskBeforeLeaving isChanged={isChanged} />
      {general && (
        <Notice role="alert" tone="problem" className="md:px-5">
          {general}
          <ErrorReference error={error} />
        </Notice>
      )}
      <Segmented
        legend="Kind of account"
        isLegendHidden
        options={kinds}
        value={draft.kind}
        onValueChange={(kind) => setDraft({ ...draft, kind })}
        className="[&_label]:flex-1"
      />
      <Field label={label.service} error={wrong('service')}>
        {(control) => (
          <Input {...control} {...input('service')} autoComplete="off" />
        )}
      </Field>
      <Field label={label.number} help={label.notACard} error={wrong('number')}>
        {(control) => (
          <Input
            {...control}
            {...input('number')}
            // An account number can have letters in it.
            inputMode={draft.kind === 'MOBILE_MONEY' ? 'tel' : 'text'}
            autoComplete="off"
            spellCheck={false}
          />
        )}
      </Field>
      <Field
        label="Name on the account"
        help={`Whoever pays you can compare it with the name their ${label.compare} shows.`}
        error={wrong('accountName')}
      >
        {(control) => (
          <Input {...control} {...input('accountName')} autoComplete="name" />
        )}
      </Field>
      <div className="flex flex-wrap gap-2.5">
        {/* Not disabled while it saves, as that would lose the focus. */}
        <Button type="submit" size="lg">
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => {
            if (isBusy) return
            if (isChanged) setAsking(true)
            else onDone()
          }}
        >
          Go back
        </Button>
        {detail && (
          <ConfirmDialog
            trigger={
              <Button
                type="button"
                size="lg"
                variant="destructive"
                disabled={isBusy}
                className="sm:ml-auto"
              >
                {remove.isPending ? 'Removing…' : 'Remove'}
              </Button>
            }
            title={`Remove ${start.service}?`}
            description="People who owe you won’t see it any more."
            confirmLabel="Remove"
            dismissLabel="Keep it"
            destructive
            onConfirm={() => {
              save.reset()
              remove.mutate()
            }}
          />
        )}
      </div>
      <ConfirmDialog
        open={isAsking}
        title="Leave without saving?"
        description="Your changes will be lost."
        confirmLabel="Leave"
        dismissLabel="Keep editing"
        destructive
        onConfirm={() => onDone()}
        onDismiss={() => setAsking(false)}
      />
    </form>
  )
}

function describeError(error: Error): string {
  switch (error instanceof ApiError && error.code) {
    case 'PAYMENT_DETAILS_LIMIT_REACHED':
      return `You already have ${MOST_DETAILS}, which is the most. Remove one to add another.`
    // The API's own words have an id in them.
    case 'PAYMENT_DETAIL_NOT_FOUND':
      return 'This was removed in the meantime. Go back, and add it again if you still want it.'
    default:
      return describeFailure(error)
  }
}
