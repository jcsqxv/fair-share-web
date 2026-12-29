import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { CurrencySelect } from '@/money/CurrencySelect'
import { useUpdateAccount } from './useUpdateAccount'

const fields = ['displayName', 'defaultCurrency'] as const

type ProfileSectionProps = { account: components['schemas']['UserDetailDTO'] }

export function ProfileSection({ account }: ProfileSectionProps) {
  const [name, setName] = useState(account.displayName)
  const [currency, setCurrency] = useState(account.defaultCurrency)
  // As the form started. Another tab can change the account meanwhile.
  const [start] = useState(account)
  // From the first try on, the message keeps up with what is typed.
  const [tries, setTries] = useState(0)
  const tell = useTell()
  const update = useUpdateAccount(() => tell('Changes saved'))

  const problem = checkName(name)
  const isChanged =
    (name.trim() !== start.displayName &&
      name.trim() !== account.displayName) ||
    (currency !== start.defaultCurrency && currency !== account.defaultCurrency)
  const isOther = currency !== account.defaultCurrency
  const isInvalid =
    update.error instanceof ApiError && update.error.code === 'VALIDATION_ERROR'
  const refused = formErrors(isInvalid ? update.error : null, fields)
  const general = isInvalid
    ? refused.general.join(' ')
    : update.error && describeFailure(update.error)

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [tries, update.error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (update.isPending) return
    update.reset()
    setTries(tries + 1)
    if (problem) return
    const displayName = name.trim()
    setName(displayName)
    const changes = {
      ...(displayName !== account.displayName && { displayName }),
      ...(currency !== account.defaultCurrency && {
        defaultCurrency: currency,
      }),
    }
    if (Object.keys(changes).length === 0) tell('Nothing to save')
    else update.mutate(changes)
  }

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
          <ErrorReference error={update.error} />
        </Notice>
      )}
      <Field
        label="Your name"
        error={(tries > 0 && problem) || refused.fields.displayName}
      >
        {(control) => (
          <Input
            {...control}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
          />
        )}
      </Field>
      <div>
        <CurrencySelect
          label="Your currency"
          value={currency}
          onValueChange={setCurrency}
          error={refused.fields.defaultCurrency}
        />
        <div className="mt-2 text-pretty text-muted-foreground">
          {/* Always there, or a screen reader wouldn't notice it change. */}
          <p role="status">
            {isOther &&
              `Your groups keep their own currency. What you owe and what you’re owed doesn’t change. From now on, new expenses also show your share in ${currency}, and new groups start with it.`}
          </p>
          {!isOther && (
            <p>
              New groups start with it. In groups that use another currency,
              your share is also shown in yours.
            </p>
          )}
        </div>
      </div>
      {/* Not disabled while it saves, as that would lose the focus. */}
      <Button type="submit" size="lg" className="self-start">
        {update.isPending ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  )
}

/** By the API's rules. */
function checkName(name: string): string | undefined {
  const { length } = name.trim()
  if (length === 0) return 'Enter your name'
  if (length < 3) return 'Use at least 3 characters'
  if (length > 60) return 'Use at most 60 characters'
}
