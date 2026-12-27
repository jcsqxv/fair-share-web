import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { Outcome } from '@/components/Outcome'
import { useOutcome } from '@/components/useOutcome'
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
  // From the first try on, the message keeps up with what is typed.
  const [tries, setTries] = useState(0)
  const [report, tell] = useOutcome()
  const update = useUpdateAccount(() => tell('Saved'))

  const problem = checkName(name)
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
      {general && (
        <Notice role="alert" tone="problem" className="md:px-5">
          {general}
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
        <p className="mt-2 text-pretty text-muted-foreground">
          New groups start with it. In groups that use another currency, your
          share is also shown in yours.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 [&_[role=status]]:mb-0">
        {/* Not disabled while it saves, as that would lose the focus. */}
        <Button type="submit" size="lg">
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
        <Outcome report={report} />
      </div>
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
