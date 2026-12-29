import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'

import { shapeOf } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorReference } from '@/components/ErrorReference'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { PageTitle } from '@/components/PageTitle'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { CurrencySelect } from '@/money/CurrencySelect'
import { currencyInWords } from '@/money/describeCurrency'
import { checkDetails, type Details } from './details'
import { DetailsFields } from './DetailsFields'
import { GroupsLeft } from './GroupRoom'
import { saveFirstCurrency } from './saveFirstCurrency'
import { mostGroups } from './room'
import { useFirstCurrency } from './useFirstCurrency'
import { useGroupRoom } from './useGroupRoom'

const fields = ['name', 'description', 'currency'] as const
type Problems = Partial<Record<(typeof fields)[number], string>>

export function NewGroupPage() {
  usePageTitle('New group')
  const navigate = useNavigate()
  const tell = useTell()
  const queryClient = useQueryClient()
  const account = useAccount()
  const places = useGroupRoom()
  // A group of the person's says how many can be in one, if one is loaded.
  const memberLimit = queryClient
    .getQueriesData<components['schemas']['GroupDetailDTO']>({
      predicate: ({ queryKey }) =>
        queryKey[0] === 'groups' && queryKey[2] === 'detail',
    })
    .find(([, group]) => group)?.[1]?.memberLimit

  const [details, setDetails] = useState<Details>({ name: '', description: '' })
  const [chosenCurrency, setCurrency] = useState<string>()
  // From the first try on, the messages keep up with what is typed.
  const [tries, setTries] = useState(0)
  const suggested = useFirstCurrency()
  // The default arrives late, and mustn't replace what the person chose.
  const currency = chosenCurrency ?? suggested.currency

  const saved = useRef(false)

  const create = useMutation({
    mutationFn: ({
      body,
    }: {
      body: components['schemas']['CreateGroupRequest']
      isFirst: boolean
    }) => unwrap(api.POST('/api/v1/groups', { body })),
    // After a failure too, as the group may exist: see `maybeCreated`.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['groups', 'list'] }),
    onSuccess: (group, { isFirst }) => {
      saved.current = true
      // Not waited for: the group is what was asked for.
      if (isFirst) void saveFirstCurrency(queryClient, group.currency)
      tell(`${group.name} is ready`)
      return navigate(`/groups/${group.id}`, { replace: true })
    },
  })

  const found: Problems = checkDetails(details)
  if (!currency) found.currency = 'Choose a currency'

  const failure = formErrors(create.error, fields)
  const shown: Problems = { ...failure.fields, ...(tries > 0 && found) }

  // The API can't tell a repeat from a second group, so when no answer came
  // back, only the person can check whether the first one worked.
  const maybeCreated = create.isError && !(create.error instanceof ApiError)

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [tries, create.error])

  const isChanged =
    details.name.trim() !== '' ||
    details.description.trim() !== '' ||
    currency !== suggested.currency

  // A second click can come before the button is drawn as disabled.
  const saving = useRef(false)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (saving.current) return

    create.reset()
    setTries(tries + 1)
    if (Object.keys(found).length > 0) return

    saving.current = true
    // Kept, as the suggestion changes once there's a group, and after a lost
    // connection there may be one.
    setCurrency(currency)
    create.mutate(
      {
        body: {
          name: details.name.trim(),
          description: details.description.trim() || null,
          currency,
          endDate: null,
        },
        isFirst: suggested.isFirst,
      },
      {
        onSettled: () => {
          saving.current = false
        },
      },
    )
  }

  // Not after a try: what was typed stays, beside what the API answered.
  if (places?.isFull && create.isIdle) {
    return (
      <>
        <PageTitle>New group</PageTitle>
        <div className="max-w-180 px-5 pb-10 md:px-10 md:pb-16">
          <h2 className="text-xl leading-snug font-medium">
            {mostGroups(places)}
          </h2>
          <p className="mt-2 mb-6 text-pretty">
            Leave one, or archive one you run, to make a new one. Archived
            groups don’t count.
          </p>
          <Button asChild size="lg">
            <Link to="/">See your groups</Link>
          </Button>
        </div>
      </>
    )
  }

  return (
    <div className="grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div>
        <PageTitle>New group</PageTitle>
        {/* Our own checks explain more than the browser's. */}
        <form
          ref={form}
          noValidate
          onSubmit={submit}
          className="flex flex-col items-start gap-5.5 px-5 pb-10 *:not-last:w-full md:pr-14 md:pb-16 md:pl-10"
        >
          <AskBeforeLeaving isChanged={isChanged} saved={saved} />
          {maybeCreated ? (
            <Notice
              role="alert"
              tone="problem"
              className="md:px-5"
              action={
                <Button asChild variant="outline">
                  <Link to="/">Go to Home</Link>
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
                <ErrorReference error={create.error} />
              </Notice>
            )
          )}
          <DetailsFields
            details={details}
            problems={shown}
            onChange={setDetails}
          />
          <div>
            <CurrencySelect
              value={currency}
              onValueChange={setCurrency}
              error={shown.currency}
            />
            <p className="mt-2 text-pretty text-muted-foreground">
              You can’t change the currency later. Expenses in other currencies
              are converted into it.
              {suggested.isFirst &&
                ' This becomes your own currency too. You can change yours later.'}
            </p>
          </div>
          {places && (
            <p className="text-pretty text-muted-foreground">
              <GroupsLeft {...places} />
            </p>
          )}
          <Button type="submit" size="lg" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create group'}
          </Button>
        </form>
      </div>
      <Preview
        name={details.name.trim()}
        currency={currency}
        userId={account.data?.id}
        memberLimit={memberLimit}
      />
    </div>
  )
}

/** The group as it will be. */
function Preview({
  name,
  currency,
  userId,
  memberLimit,
}: {
  name: string
  currency: string
  /** Missing while the account is loading. */
  userId: string | undefined
  /** Null or missing where no number is known. */
  memberLimit: number | null | undefined
}) {
  return (
    <div className="relative mx-5 mb-10 min-h-60 overflow-hidden block-you p-6 md:mt-8 md:mr-10 md:mb-0 md:ml-0">
      {userId && (
        <ShapeArt
          shape={shapeOf(userId)}
          className="absolute right-0 bottom-0 h-[72%] fill-you-shape"
        />
      )}
      <div className="relative">
        {/* Hidden, as it only repeats what the form says. */}
        <div aria-hidden="true">
          <p className="text-[min(1.625rem,9vw)] leading-tight font-medium wrap-anywhere">
            {name || 'Your group'}
          </p>
          <p className="mt-1">
            {currency ? currencyInWords(currency) : '\u00A0'}
          </p>
        </div>
        <p className="mt-10">
          You’re the first member and the admin. Next, invite people
          {memberLimit == null ? '' : `: up to ${memberLimit} can be in it`}.
        </p>
      </div>
    </div>
  )
}
