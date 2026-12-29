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
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { CurrencySelect } from '@/money/CurrencySelect'
import { PhoneField } from '@/phone/PhoneField'
import { guessRegion, readAbroad, readPhone } from '@/phone/phoneNumber'
import { SigningIn } from './SigningIn'
import { useUpdateAccount } from './useUpdateAccount'

const fields = ['displayName', 'phoneNumber', 'defaultCurrency'] as const

const all = new Intl.ListFormat('en-GB', { type: 'conjunction' })

type ProfileSectionProps = { account: components['schemas']['UserDetailDTO'] }

export function ProfileSection({ account }: ProfileSectionProps) {
  const [name, setName] = useState(account.displayName)
  const [currency, setCurrency] = useState(account.defaultCurrency)
  const [phone, setPhone] = useState(
    () =>
      readAbroad(account.phoneNumber ?? '') ?? {
        region: guessRegion(account.defaultCurrency),
        rest: '',
      },
  )
  const [isAskingToRemove, setAskingToRemove] = useState(false)
  const leavingRef = useRef(false)
  // As the form started. Another tab can change the account meanwhile.
  const [start] = useState(account)
  // From the first try on, the message keeps up with what is typed.
  const [tries, setTries] = useState(0)
  const tell = useTell()
  // Its dialog is gone by then, and has nothing to give the focus back to.
  const wasAsked = useRef(false)
  const update = useUpdateAccount(() =>
    tell('Changes saved', { takesFocus: wasAsked.current }),
  )

  const problem = checkName(name)
  const { number, problem: phoneProblem } = readPhone(phone)
  const shownIn = all.format(account.phoneNumberShownIn.map(({ name }) => name))
  const isChanged =
    (name.trim() !== start.displayName &&
      name.trim() !== account.displayName) ||
    (number !== (start.phoneNumber ?? '') &&
      number !== (account.phoneNumber ?? '')) ||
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
    wasAsked.current = false
    setTries(tries + 1)
    if (problem || number === undefined) return
    if (!number && account.phoneNumber && shownIn) setAskingToRemove(true)
    else save(number)
  }

  function save(phoneNumber: string) {
    const displayName = name.trim()
    setName(displayName)
    setPhone(readAbroad(phoneNumber) ?? { ...phone, rest: '' })
    const changes = {
      ...(displayName !== account.displayName && { displayName }),
      ...(phoneNumber !== (account.phoneNumber ?? '') && { phoneNumber }),
      ...(currency !== account.defaultCurrency && {
        defaultCurrency: currency,
      }),
    }
    if (Object.keys(changes).length === 0) tell('Nothing to save')
    else update.mutate(changes)
  }

  return (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-5.5"
      >
        <AskBeforeLeaving isChanged={isChanged} saved={leavingRef} />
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
          <PhoneField
            value={phone}
            onValueChange={setPhone}
            error={(tries > 0 && phoneProblem) || refused.fields.phoneNumber}
          />
          <p className="mt-2 text-pretty wrap-anywhere text-muted-foreground">
            {shownIn
              ? `Shown in ${shownIn}. You choose this in each group, under People. Other groups can’t see it.`
              : 'Nobody sees it until you show it in a group, under People.'}
          </p>
        </div>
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
      <ConfirmDialog
        open={isAskingToRemove}
        title="Remove your phone number?"
        description={`It’s shown in ${shownIn}, and goes from there too.`}
        confirmLabel="Remove"
        dismissLabel="Keep it"
        destructive
        onConfirm={() => {
          setAskingToRemove(false)
          wasAsked.current = true
          save('')
        }}
        onDismiss={() => setAskingToRemove(false)}
      />
      <SigningIn
        account={account}
        isChanged={isChanged}
        leavingRef={leavingRef}
      />
    </>
  )
}

/** By the API's rules. */
function checkName(name: string): string | undefined {
  const { length } = name.trim()
  if (length === 0) return 'Enter your name'
  if (length < 3) return 'Use at least 3 characters'
  if (length > 60) return 'Use at most 60 characters'
}
