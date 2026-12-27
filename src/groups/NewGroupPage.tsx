import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeftIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { today } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
    <div className="mx-auto flex w-full max-w-154 flex-col gap-5">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4.5" />
        Your groups
      </Link>
      <h1 className="text-[1.75rem] leading-tight sm:text-[2.125rem]">
        New group
      </h1>
      <Card>
        {/* Our own checks explain more than the browser's. */}
        <form
          ref={form}
          noValidate
          onSubmit={submit}
          className="flex flex-col gap-4.5"
        >
          {maybeCreated ? (
            <Notice
              role="alert"
              tone="problem"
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
              <Notice role="alert" tone="problem">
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
          <div className="grid items-start gap-4.5 sm:grid-cols-2">
            <CurrencySelect
              value={currency}
              onValueChange={setCurrency}
              error={shown.currency}
            />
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
          </div>
          <p className="rounded-xl bg-muted px-4 py-3.5">
            The currency can’t be changed later. Expenses in other currencies
            are converted into it.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create group'}
            </Button>
            <Button asChild variant="link">
              <Link to="/">Cancel</Link>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
