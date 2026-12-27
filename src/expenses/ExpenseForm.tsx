import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from 'react'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { nameDate, today } from '@/app/dates'
import { FormRow } from '@/components/FormRow'
import { PhotosField } from '@/components/PhotosField'
import { Avatar } from '@/components/ui/avatar'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { AmountBlock } from '@/money/AmountBlock'
import { CurrencySelect } from '@/money/CurrencySelect'
import { formatAmount, formatMoney, MAX_AMOUNT } from '@/money/money'
import { refuseTooLarge } from '@/money/refuseTooLarge'
import { toRequest, workOut, type Draft, type Person } from './draft'
import { EqualRows, ExactRows, PayerRows } from './PeopleRows'
import { describeSaveError, type FieldErrors } from './saveError'
import { SavePanel } from './SavePanel'
import { useCategories } from './useExpenses'

type ExpenseFormProps = {
  groupId: string
  groupCurrency: string
  /** What the form starts with. Later changes to it are ignored. */
  start: Draft
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  isNew: boolean
  /** How many photos it has already. */
  savedPhotos?: number
  isSaving: boolean
  error: Error | null
  /** Takes the place of the message for `error`. */
  notice?: ReactNode
  onSave: (
    body: components['schemas']['ExpenseRequest'],
    photos: readonly File[],
  ) => void
}

/** The ones always offered, besides what the group has used. */
const CATEGORIES = ['Food', 'Home', 'Transport', 'Fun', 'Other']
/** With more people than this, who paid is a list instead of buttons. */
const MOST_BUTTONS = 5
const MOST_AVATARS = 5
const SEVERAL = 'several'
const names = new Intl.ListFormat('en-GB', { type: 'conjunction' })

export function ExpenseForm({
  groupId,
  groupCurrency,
  start,
  people,
  shapes,
  isNew,
  savedPhotos = 0,
  isSaving,
  error,
  notice,
  onSave,
}: ExpenseFormProps) {
  const [draft, setDraft] = useState(start)
  const [photos, setPhotos] = useState<readonly File[]>([])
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

  const { currency, paidBy, split } = draft
  const sums = workOut(draft, people)
  const { problems } = sums

  const failure = describeSaveError(error, groupCurrency, isNew)
  const missing = findMissing(draft)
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
  const wrongDate = wrongIn('expenseDate', 'date')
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

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    // The message, when no field is to blame.
    form.current
      ?.querySelector<HTMLElement>(
        '[aria-invalid], [data-problem] input, [role=alert][tabindex]',
      )
      ?.focus()
  }, [tries, error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isSaving) return
    setTries(tries + 1)
    if (Object.keys({ ...problems, ...missing }).length > 0) return
    setChanged(new Set())
    onSave(toRequest(draft, people, sums), photos)
  }

  const on = (ids: { has: (userId: string) => boolean }) =>
    people.filter(({ userId }) => ids.has(userId))
  const label = ({ short, left }: Person) => (left ? `${short} (left)` : short)
  const payers = paidBy === 'one' ? on(new Set([draft.payer])) : on(sums.paid)
  const included = on(new Set(draft.included))
  const most = formatMoney(MAX_AMOUNT, currency)
  const photoCount = savedPhotos + photos.length

  return (
    <form
      ref={form}
      // Our own checks explain more than the browser's.
      noValidate
      onSubmit={submit}
    >
      <AmountBlock
        label="How much?"
        tone="you"
        value={draft.amount}
        onValueChange={(amount, event) => {
          const isRefused = refuseTooLarge(event, draft.amount, currency)
          setWasRefused(isRefused)
          setHasLeftAmount(false)
          if (!isRefused) change({ amount })
        }}
        onBlur={() => setHasLeftAmount(true)}
        placeholder={formatAmount(sums.total, currency)}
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
                ? `Added up from ${sums.addedUpFrom === 'shares' ? 'the split' : 'what people paid'}`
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
            >
              {notice || failure.general}
            </Notice>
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
                  : 'Several people'
              }
              art={<Shapes people={payers} shapes={shapes} />}
              hasProblem={Boolean(problems.payments)}
              isRed={Boolean(problems.payments)}
            >
              <Segmented
                legend="Paid by"
                isLegendHidden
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
              {paidBy === 'several' ? (
                <ExactRows
                  legend="What each person paid"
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
                    people={people}
                    shapes={shapes}
                    payer={draft.payer}
                    onChange={(payer) => change({ payer })}
                  />
                )
              )}
            </FormRow>
            <FormRow
              label="Split"
              value={
                split === 'exact'
                  ? 'Exact amounts'
                  : `Equally, ${included.length === people.length ? `all ${people.length}` : `${included.length} of ${people.length}`}`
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
              <Segmented
                legend="Split"
                isLegendHidden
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
              label="Date"
              value={draft.date ? nameDate(draft.date) : 'None'}
              hasProblem={Boolean(wrongDate)}
            >
              <Field label="Date" isLabelHidden error={wrongDate}>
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
              label="Photos"
              value={
                photoCount === 0
                  ? 'None'
                  : photoCount === 1
                    ? '1 photo'
                    : `${photoCount} photos`
              }
            >
              <PhotosField
                photos={photos}
                onPhotosChange={setPhotos}
                saved={savedPhotos}
              />
            </FormRow>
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
        <SavePanel
          draft={draft}
          people={people}
          sums={sums}
          saveLabel={isNew ? 'Save expense' : 'Save changes'}
          isSaving={isSaving}
        />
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

/** What the sums don't cover. The API has the same limits. */
function findMissing({ title, date, category, notes }: Draft): FieldErrors {
  const found: FieldErrors = {}
  if (!title.trim()) found.title = 'Say what it was for'
  else if (title.trim().length > 120) {
    found.title = 'Use at most 120 characters'
  }
  if (!date) found.expenseDate = 'Choose a date'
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
