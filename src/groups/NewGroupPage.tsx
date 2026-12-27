import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { today } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { Textarea } from '@/components/ui/textarea'
import { CurrencySelect } from '@/money/CurrencySelect'

const fields = ['name', 'description', 'currency', 'endDate'] as const
type Problems = Partial<Record<(typeof fields)[number], string>>

export function NewGroupPage() {
  usePageTitle('New group')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const account = useAccount()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [chosenCurrency, setCurrency] = useState<string>()
  const [endDate, setEndDate] = useState('')
  const [problems, setProblems] = useState<Problems>({})
  // The default arrives late, and mustn't replace what the person chose.
  const currency = chosenCurrency ?? account.data?.defaultCurrency ?? ''

  const create = useMutation({
    mutationFn: (body: components['schemas']['CreateGroupRequest']) =>
      unwrap(api.POST('/api/v1/groups', { body })),
    // After a failure too, as the group may exist: see `maybeCreated`.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['groups', 'list'] }),
    onSuccess: (group) => navigate(`/groups/${group.id}`, { replace: true }),
  })

  const failure = formErrors(create.error, fields)
  const shown: Problems = { ...failure.fields, ...problems }

  // The API can't tell a repeat from a second group, so when no answer came
  // back, only the person can check whether the first one worked.
  const maybeCreated = create.isError && !(create.error instanceof ApiError)

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [problems, create.error])

  // A second click can come before the button is drawn as disabled.
  const saving = useRef(false)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (saving.current) return

    const found: Problems = {}
    if (!name.trim()) found.name = 'Enter a name'
    else if (name.trim().length > 80) found.name = 'Use at most 80 characters'
    if (description.trim().length > 300) {
      found.description = 'Use at most 300 characters'
    }
    if (!currency) found.currency = 'Choose a currency'
    if (endDate && endDate <= today()) {
      found.endDate = 'Choose a date after today'
    }
    create.reset()
    setProblems(found)
    if (Object.keys(found).length > 0) return

    saving.current = true
    create.mutate(
      {
        name: name.trim(),
        description: description.trim() || null,
        currency,
        endDate: endDate || null,
      },
      {
        onSettled: () => {
          saving.current = false
        },
      },
    )
  }

  return (
    <>
      <PageTitle>New group</PageTitle>
      <Preview name={name.trim()} currency={currency} />
      {/* Our own checks explain more than the browser's. */}
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        className="flex max-w-3xl flex-col gap-7 px-5 pt-7 md:px-10 md:pt-10 md:pb-16"
      >
        {maybeCreated ? (
          <Notice
            role="alert"
            tone="problem"
            className="md:px-5"
            action={
              <Button asChild variant="outline">
                <Link to="/">See your groups</Link>
              </Button>
            }
          >
            The connection dropped, so the group may or may not have been
            created. Check your groups before you try again.
          </Notice>
        ) : (
          failure.general.length > 0 && (
            <Notice role="alert" tone="problem" className="md:px-5">
              {failure.general.join(' ')}
            </Notice>
          )
        )}
        <Field label="Name" help="Up to 80 characters" error={shown.name}>
          {(control) => (
            <Input
              {...control}
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
        <Field label="Description" optional error={shown.description}>
          {(control) => (
            <Textarea
              {...control}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this group for?"
            />
          )}
        </Field>
        <div className="flex flex-col gap-3">
          <CurrencySelect
            value={currency}
            onValueChange={setCurrency}
            error={shown.currency}
          />
          <p className="text-[1.0625rem] text-pretty text-muted-foreground">
            You can’t change the currency later. Expenses in other currencies
            are converted into it.
          </p>
        </div>
        <Field label="End date" optional error={shown.endDate}>
          {(control) => (
            <Input
              {...control}
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          )}
        </Field>
        <div className="max-md:sticky max-md:bottom-0 max-md:-mx-5 max-md:border-t-4 max-md:border-foreground max-md:bg-background max-md:px-5 max-md:py-3">
          <Button
            type="submit"
            className="max-md:w-full md:min-h-14 md:px-7 md:text-lg"
            disabled={create.isPending}
          >
            {create.isPending ? 'Creating…' : 'Create group'}
          </Button>
        </div>
      </form>
    </>
  )
}

/** How the group will look. Hidden, as it only repeats what is typed below. */
function Preview({ name, currency }: { name: string; currency: string }) {
  return (
    <div
      aria-hidden="true"
      className="relative flex min-h-37.5 flex-col justify-between gap-4 overflow-hidden block-you px-5 py-3.5 md:min-h-60 md:px-10 md:py-6.5"
    >
      <svg
        viewBox="0 0 100 100"
        className="absolute right-0 bottom-0 h-full fill-you-shape"
      >
        <path d="M0 100A100 100 0 0 1 100 0V100Z" />
      </svg>
      <span className="relative font-medium md:text-xl">Your new group</span>
      <span className="relative">
        <span
          className={`line-clamp-2 pb-[0.1em] leading-none font-medium tracking-[-0.04em] wrap-anywhere ${name.length > 16 ? 'text-3xl md:text-5xl' : 'text-[2.75rem] md:text-8xl'}`}
        >
          {name || 'Name it'}
        </span>
        <span className="mt-1.5 block font-normal md:text-[1.1875rem]">
          {currency ? `in ${currency}` : '\u00A0'}
        </span>
      </span>
    </div>
  )
}
