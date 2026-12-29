import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
} from 'react'

import type { Shape } from '@/account/shapes'
import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { formatDate, nameDate, onDate, today } from '@/app/dates'
import { ErrorReference } from '@/components/ErrorReference'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { FormRow } from '@/components/FormRow'
import { PhotosField } from '@/components/PhotosField'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { AmountBlock } from '@/money/AmountBlock'
import { CurrencySelect } from '@/money/CurrencySelect'
import { MAX_AMOUNT, shownAmount, shownMoney } from '@/money/money'
import { refuseTooLarge } from '@/money/refuseTooLarge'
import type { Repeat } from '@/recurring/requests'
import {
  describeSchedule,
  dueFrom,
  LAST_DAY,
  scheduleFrom,
  todayInUtc,
} from '@/recurring/schedule'
import { Hint } from '@/tour/Hint'
import { useHint } from '@/tour/useHint'
import { useSeen } from '@/tour/useSeen'
import { isChanged, toRequest, workOut, type Draft, type Person } from './draft'
import { EqualRows, ExactRows, PayerRows } from './PeopleRows'
import { describeSaveError, type FieldErrors } from './saveError'
import { SavePanel } from './SavePanel'
import { useCategories } from './useExpenses'

type ExpenseFormProps = {
  groupId: string
  groupCurrency: string
  /** What the form starts with. Later changes to it are ignored. */
  start: Draft
  /** The photos it starts with, chosen before the form started again. */
  startPhotos?: readonly File[]
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  isNew: boolean
  /** Whether it's one that repeats that is being changed. */
  isRecurring?: boolean
  /** How many photos it has already. */
  savedPhotos?: number
  isSaving: boolean
  error: Error | null
  /** What saving does to what is on hold, when something is. */
  onHold?: string | undefined
  /** Takes the place of the message for `error`. */
  notice?: ReactNode
  /** For when someone else changed it first. */
  theirs?: {
    isLoading: boolean
    error: Error | null
    /** Starts the form again from their version, with the photos chosen here. */
    onSee: (photos: readonly File[]) => void
  }
  /** Given when it can't be saved any more: why, and the way back. */
  gone?: { reason: string; action: ReactNode }
  /** Set once it's saved, so that leaving then isn't asked about. */
  saved: RefObject<boolean>
  onSave: (
    body: components['schemas']['ExpenseRequest'],
    photos: readonly File[],
    /** Missing for an expense that is added once. */
    repeat: Repeat | undefined,
    /** Whether to replace what someone else saved meanwhile. */
    anyway: boolean,
  ) => void
}

/** The value of the button that saves over someone else's change. */
const ANYWAY = 'anyway'

/** The ones always offered, besides what the group has used. */
const CATEGORIES = ['Food', 'Home', 'Transport', 'Fun', 'Other']
/** With more people than this, who paid is a list instead of buttons. */
const MOST_BUTTONS = 5
const MOST_AVATARS = 5
const SEVERAL = 'several'
const often = [
  { value: '', label: 'Never' },
  { value: 'WEEKLY', label: 'Every week' },
  { value: 'MONTHLY', label: 'Every month' },
] as const
const names = new Intl.ListFormat('en-GB', { type: 'conjunction' })

export function ExpenseForm({
  groupId,
  groupCurrency,
  start,
  startPhotos = [],
  people,
  shapes,
  isNew,
  isRecurring = false,
  savedPhotos = 0,
  isSaving,
  error,
  onHold,
  notice,
  theirs,
  gone,
  saved,
  onSave,
}: ExpenseFormProps) {
  const [initial] = useState(start)
  const [draft, setDraft] = useState(initial)
  const [photos, setPhotos] = useState(startPhotos)
  /** Which try the mistakes belong to. Before the first most aren't shown. */
  const [tries, setTries] = useState(0)
  /** Changing a field takes away what the API said about it. */
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set())
  const [hasLeftAmount, setHasLeftAmount] = useState(false)
  const [wasRefused, setWasRefused] = useState(false)
  const change = (changes: Partial<Draft>) => {
    setDraft((before) => ({ ...before, ...changes }))
    setChanged((before) => new Set([...before, ...Object.keys(changes)]))
  }

  const { see } = useSeen()
  const hint = useHint(isNew ? ['hint-recurring', 'hint-photos'] : [])
  const hinted = (name: 'hint-recurring' | 'hint-photos') =>
    isNew && {
      hint: hint === name && <Hint name={name} className="mb-4" />,
      onOpen: () => see(name),
    }

  const { currency, paidBy, split, repeats } = draft
  const paidByHelp = useId()
  const sharedByHelp = useId()
  const sums = workOut(draft, people)
  const { problems } = sums

  const failure = describeSaveError(error, groupCurrency, isNew)
  const first = firstDate(draft)
  const missing = findMissing(draft, first)
  const wrongIn = (field: keyof FieldErrors, key: keyof Draft) =>
    (tries > 0 ? missing[field] : undefined) ??
    (changed.has(key) ? undefined : failure.fields[field])
  const showsAmount =
    tries > 0 ||
    problems.amount?.isTooLarge ||
    // Nobody wants to be corrected while still typing.
    (hasLeftAmount && draft.amount.trim())
  const wrongAmount =
    (showsAmount ? problems.amount?.text : undefined) ??
    wrongIn('amount', 'amount') ??
    wrongIn('currency', 'currency')
  const wrongDate =
    wrongIn('expenseDate', 'date') ?? wrongIn('startDate', 'date')
  const wrongEnd = wrongIn('endDate', 'endDate')
  const wrongCategory = wrongIn('category', 'category')
  const wrongNote = wrongIn('notes', 'notes')

  const used = useCategories(groupId).data ?? []
  const categories = [
    ...new Set([
      ...CATEGORIES,
      ...used,
      ...(start.category ? [start.category] : []),
    ]),
  ]

  const isGone = Boolean(error && gone)
  const isConflict = error instanceof ApiError && error.code === 'EDIT_CONFLICT'
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    // The message, when no field is to blame.
    form.current
      ?.querySelector<HTMLElement>(
        '[aria-invalid], [data-problem] input, [role=alert][tabindex]',
      )
      ?.focus()
  }, [tries, error, isGone])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isSaving || isGone) return
    const { submitter } = event.nativeEvent
    const anyway =
      submitter instanceof HTMLButtonElement && submitter.value === ANYWAY
    setTries(tries + 1)
    if (Object.keys({ ...problems, ...missing }).length > 0) return
    setChanged(new Set())
    const body = toRequest(draft, people, sums)
    if (repeats)
      onSave(body, [], { frequency: repeats, endDate: draft.endDate }, anyway)
    else onSave(body, photos, undefined, anyway)
  }

  const on = (ids: { has: (userId: string) => boolean }) =>
    people.filter(({ userId }) => ids.has(userId))
  const label = ({ short, left }: Person) => (left ? `${short} (left)` : short)
  const payers = paidBy === 'one' ? on(new Set([draft.payer])) : on(sums.paid)
  const included = on(new Set(draft.included))
  const most = shownMoney(MAX_AMOUNT, currency)
  const photoCount = savedPhotos + photos.length

  function repeat(value: Draft['repeats']) {
    const { date } = draft
    // One that repeats starts today or later, and any other is from the past.
    const [earliest, latest] = [todayInUtc(), today()]
    change({
      repeats: value,
      ...(value && date < earliest && { date: earliest }),
      ...(!value && date > latest && { date: latest }),
    })
  }

  return (
    <form
      ref={form}
      // Our own checks explain more than the browser's.
      noValidate
      onSubmit={submit}
    >
      <AskBeforeLeaving
        isChanged={photos.length > 0 || isChanged(draft, initial)}
        saved={saved}
      />
      <AmountBlock
        label="How much?"
        tone="you"
        value={draft.amount}
        onValueChange={(amount) => {
          setWasRefused(false)
          setHasLeftAmount(false)
          change({ amount })
        }}
        isRefused={(amount) => refuseTooLarge(amount, draft.amount, currency)}
        onRefused={() => {
          setWasRefused(true)
          setHasLeftAmount(false)
        }}
        onBlur={() => setHasLeftAmount(true)}
        placeholder={shownAmount(sums.total, currency)}
        isFilledIn={sums.addedUpFrom !== undefined}
        currency={
          <CurrencySelect
            compact
            value={currency}
            onValueChange={(value) => change({ currency: value })}
          />
        }
        error={wrongAmount}
        help={
          <>
            {currency !== groupCurrency && (
              <span className="block">
                Converted into {groupCurrency} at that day’s rate when you save
              </span>
            )}
            <span role="status">
              {sums.addedUpFrom
                ? `Added up from ${sums.addedUpFrom === 'shares' ? 'the shares' : 'what people paid'}`
                : wasRefused
                  ? `You can’t enter more than ${most}`
                  : `Up to ${most}`}
            </span>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-9 px-5 pt-7.5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:px-10 md:pb-12">
        <div className="flex min-w-0 flex-col gap-6.5">
          {error && (notice || failure.general) && (
            <Notice
              role="alert"
              tabIndex={-1}
              tone="problem"
              className="outline-none md:px-5"
              action={
                gone
                  ? gone.action
                  : isConflict &&
                    theirs && (
                      <span className="flex flex-wrap gap-2.5">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => theirs.onSee(photos)}
                        >
                          {theirs.isLoading ? 'Loading…' : 'See their version'}
                        </Button>
                        <Button type="submit" value={ANYWAY} variant="outline">
                          Save mine anyway
                        </Button>
                      </span>
                    )
              }
            >
              {gone?.reason || notice || failure.general}
              <ErrorReference error={error} />
              {!gone && isConflict && theirs?.error && (
                <span className="block">
                  {describeFailure(theirs.error)}
                  <ErrorReference error={theirs.error} />
                </span>
              )}
            </Notice>
          )}
          {onHold && (
            <p className="block-waiting px-5 py-3.5 text-md leading-snug wrap-anywhere">
              {onHold}
            </p>
          )}
          {isRecurring && (
            <p className="text-muted-foreground">
              Changes only apply to the expenses it adds from now on.
            </p>
          )}
          <Field label="What for?" error={wrongIn('title', 'title')}>
            {(control) => (
              <Input
                {...control}
                value={draft.title}
                onChange={(event) => change({ title: event.target.value })}
                autoComplete="off"
              />
            )}
          </Field>
          <div>
            <FormRow
              label="Paid by"
              value={
                payers.length > 0
                  ? names.format(payers.map(label))
                  : paidBy === 'one'
                    ? 'Nobody yet'
                    : 'Several people'
              }
              art={<Shapes people={payers} shapes={shapes} />}
              hasProblem={Boolean(problems.payments)}
              isRed={Boolean(problems.payments)}
            >
              <Segmented
                legend="Paid by"
                isLegendHidden
                aria-describedby={paidByHelp}
                options={[
                  ...(people.length > MOST_BUTTONS
                    ? [{ value: draft.payer, label: 'One person' }]
                    : people.map((person) => ({
                        value: person.userId,
                        label: label(person),
                      }))),
                  { value: SEVERAL, label: 'Several people' },
                ]}
                value={paidBy === 'one' ? draft.payer : SEVERAL}
                onValueChange={(value) =>
                  change(
                    value === SEVERAL
                      ? { paidBy: 'several' }
                      : { paidBy: 'one', payer: value },
                  )
                }
              />
              <p id={paidByHelp} className="mt-2.5 text-muted-foreground">
                {paidBy === 'several'
                  ? 'Type what each person paid. Their shares don’t change.'
                  : 'Whose money was used.'}
              </p>
              {paidBy === 'several' ? (
                <ExactRows
                  legend="What each person paid"
                  describedBy={paidByHelp}
                  done="paid"
                  people={people}
                  shapes={shapes}
                  currency={currency}
                  texts={draft.payments}
                  onChange={(payments) => change({ payments })}
                  amounts={sums.paid}
                  rest={sums.rest.payments}
                  total={sums.total}
                  problem={problems.payments}
                />
              ) : (
                people.length > MOST_BUTTONS && (
                  <PayerRows
                    describedBy={paidByHelp}
                    people={people}
                    shapes={shapes}
                    payer={draft.payer}
                    onChange={(payer) => change({ payer })}
                  />
                )
              )}
              {paidBy === 'one' && problems.payments && (
                <p role="status" className="mt-3 font-medium text-problem-text">
                  {problems.payments.text}
                </p>
              )}
            </FormRow>
            <FormRow
              label="Shared by"
              value={
                split === 'exact'
                  ? 'Exact amounts'
                  : `${included.length === people.length ? `All ${people.length}` : `${included.length} of ${people.length}`}, equally`
              }
              art={
                <Shapes
                  people={split === 'exact' ? on(sums.shares) : included}
                  shapes={shapes}
                />
              }
              hasProblem={Boolean(problems.shares)}
              isRed={Boolean(problems.shares)}
            >
              <p id={sharedByHelp} className="mb-2.5 text-muted-foreground">
                {split === 'equal'
                  ? 'Who it was for. It doesn’t matter who paid.'
                  : 'Type each person’s share. Together they make the total.'}
              </p>
              <Segmented
                legend="Shared by"
                isLegendHidden
                aria-describedby={sharedByHelp}
                options={[
                  { value: 'equal', label: 'Equally' },
                  { value: 'exact', label: 'Exact amounts' },
                ]}
                value={split}
                onValueChange={(value) =>
                  change({
                    split: value,
                    // Whoever was left out stays out.
                    ...(value === 'exact' &&
                      isEmpty(draft.shares) && {
                        shares: Object.fromEntries(
                          people
                            .filter((person) => !included.includes(person))
                            .map(({ userId }) => [userId, '0']),
                        ),
                      }),
                  })
                }
              />
              {split === 'equal' ? (
                <EqualRows
                  describedBy={sharedByHelp}
                  people={people}
                  shapes={shapes}
                  currency={currency}
                  included={draft.included}
                  onChange={(ids) => change({ included: ids })}
                  shares={sums.shares}
                  problem={problems.shares?.text}
                />
              ) : (
                <ExactRows
                  legend="Each person’s share"
                  describedBy={sharedByHelp}
                  done="shared"
                  people={people}
                  shapes={shapes}
                  currency={currency}
                  texts={draft.shares}
                  onChange={(shares) => change({ shares })}
                  amounts={sums.shares}
                  rest={sums.rest.shares}
                  total={sums.total}
                  problem={problems.shares}
                />
              )}
            </FormRow>
            <FormRow
              label={isRecurring ? 'Next one' : 'Date'}
              value={draft.date ? nameDate(draft.date) : 'None'}
              hasProblem={Boolean(wrongDate)}
            >
              <Field
                label={isRecurring ? 'Next one' : 'Date'}
                isLabelHidden
                error={wrongDate}
              >
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    min={repeats ? todayInUtc() : undefined}
                    max={repeats ? undefined : today()}
                    value={draft.date}
                    onChange={(event) => change({ date: event.target.value })}
                  />
                )}
              </Field>
            </FormRow>
            {(isNew || isRecurring) && (
              <FormRow
                label="Recurring"
                {...hinted('hint-recurring')}
                value={
                  repeats && draft.date
                    ? describeSchedule(repeats, draft.date)
                    : (often.find(({ value }) => value === repeats)?.label ??
                      '')
                }
                hasProblem={Boolean(wrongEnd)}
              >
                <Segmented
                  legend="Recurring"
                  isLegendHidden
                  options={isRecurring ? often.slice(1) : often}
                  value={repeats}
                  onValueChange={repeat}
                />
                {repeats && (
                  <>
                    <Field
                      label="Stop after, optional"
                      error={wrongEnd}
                      className="mt-4"
                    >
                      {(control) => (
                        <Input
                          {...control}
                          type="date"
                          min={first}
                          value={draft.endDate}
                          onChange={(event) =>
                            change({ endDate: event.target.value })
                          }
                        />
                      )}
                    </Field>
                    <p role="status" className="mt-3 text-muted-foreground">
                      {first && describeFirst(first, isNew)}
                      {repeats === 'MONTHLY' &&
                        Number(draft.date.slice(8)) > LAST_DAY &&
                        ' Some months are shorter, so it uses the 28th.'}
                    </p>
                  </>
                )}
              </FormRow>
            )}
            {!isRecurring && (
              <FormRow
                label="Photos"
                {...hinted('hint-photos')}
                value={
                  repeats || photoCount === 0
                    ? 'None'
                    : photoCount === 1
                      ? '1 photo'
                      : `${photoCount} photos`
                }
              >
                {repeats ? (
                  <p className="text-muted-foreground">
                    Each expense gets its own photos, once it’s added.
                    {photos.length > 0 && ' The ones you chose won’t be saved.'}
                  </p>
                ) : (
                  <PhotosField
                    photos={photos}
                    onPhotosChange={setPhotos}
                    saved={savedPhotos}
                  />
                )}
              </FormRow>
            )}
            <FormRow
              label="Category"
              value={draft.category || 'None'}
              hasProblem={Boolean(wrongCategory)}
            >
              <Segmented
                legend="Category"
                isLegendHidden
                options={categories.map((name) => ({
                  value: name,
                  label: name,
                }))}
                value={draft.category}
                onValueChange={(category) => change({ category })}
              />
              {wrongCategory && (
                <p role="alert" className="mt-3 font-medium text-problem-text">
                  {wrongCategory}
                </p>
              )}
            </FormRow>
            <FormRow
              label="Note"
              value={draft.notes.trim() || 'None'}
              hasProblem={Boolean(wrongNote)}
            >
              <Field label="Note" isLabelHidden error={wrongNote}>
                {(control) => (
                  <Textarea
                    {...control}
                    rows={2}
                    value={draft.notes}
                    onChange={(event) => change({ notes: event.target.value })}
                  />
                )}
              </Field>
            </FormRow>
          </div>
        </div>
        {!isGone && (
          <SavePanel
            draft={draft}
            people={people}
            sums={sums}
            saveLabel={isNew ? 'Save expense' : 'Save changes'}
            isSaving={isSaving}
          />
        )}
      </div>
    </form>
  )
}

type ShapesProps = {
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
}

/** The first few people, small, after their names or number. */
function Shapes({ people, shapes }: ShapesProps) {
  return (
    <span className="flex gap-0.5">
      {people.slice(0, MOST_AVATARS).map(({ userId, isYou }) => (
        <Avatar
          key={userId}
          shape={shapes.get(userId)}
          tone={isYou ? 'you' : 'other'}
          className="size-6.5"
        />
      ))}
    </span>
  )
}

const isEmpty = (texts: Readonly<Record<string, string>>) =>
  Object.values(texts).every((text) => !text.trim())

/** The first date it's added on. None for an expense that is added once. */
const firstDate = ({ repeats, date }: Draft) =>
  repeats && date
    ? dueFrom({ ...scheduleFrom(repeats, date), endDate: null }, date)
    : undefined

/** A job adds them at night, so today's comes later than someone may expect. */
const describeFirst = (first: string, isNew: boolean) =>
  !isNew
    ? `Next ${onDate(first)}.`
    : first <= todayInUtc()
      ? 'The first one is for today, and is added by tomorrow morning.'
      : `The first one is added ${onDate(first)}.`

/** What the sums don't cover. The API has the same limits. */
function findMissing(
  { title, date, repeats, endDate, category, notes }: Draft,
  first: string | undefined,
): FieldErrors {
  const found: FieldErrors = {}
  if (!title.trim()) found.title = 'Say what it was for'
  else if (title.trim().length > 120) {
    found.title = 'Use at most 120 characters'
  }
  if (!date) found.expenseDate = 'Choose a date'
  else if (repeats) {
    if (date < todayInUtc()) found.expenseDate = 'Choose today or a later date'
    if (endDate && first && endDate < first) {
      found.endDate = `Choose ${formatDate(first)} or later, or none`
    }
  }
  // Compared in UTC, as the API does, where it can already be tomorrow.
  else if (date > dayInUtc({ days: 1 })) {
    found.expenseDate = 'Choose today or an earlier date'
  } else if (date < dayInUtc({ years: -5 })) {
    found.expenseDate = 'Choose a date in the last 5 years'
  }
  if (category.trim().length > 50) found.category = 'Use at most 50 characters'
  if (notes.trim().length > 1000) found.notes = 'Use at most 1,000 characters'
  return found
}

function dayInUtc({ days = 0, years = 0 }): string {
  const day = new Date()
  day.setUTCFullYear(day.getUTCFullYear() + years)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}
