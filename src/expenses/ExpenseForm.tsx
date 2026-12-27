import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from 'react'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { PhotoField } from '@/components/PhotoField'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/notice'
import { Segmented } from '@/components/ui/segmented'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { AmountField } from '@/money/AmountField'
import { CurrencySelect } from '@/money/CurrencySelect'
import { toAmountText } from '@/money/money'
import { toRequest, workOut, type Draft, type Person, type Sums } from './draft'
import { EqualRows, ExactRows } from './PeopleRows'
import { describeSaveError, type FieldErrors } from './saveError'
import { SavePanel } from './SavePanel'
import { SharesPreview } from './SharesPreview'
import { useCategories } from './useExpenses'

type ExpenseFormProps = {
  groupId: string
  groupCurrency: string
  /** What the form starts with. Later changes to it are ignored. */
  start: Draft
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  isNew: boolean
  /** Whether a new photo would replace one. */
  hasReceipt?: boolean
  /** Payers with proof, which the API deletes when they stop being one. */
  withProof?: readonly string[]
  isSaving: boolean
  error: Error | null
  /** Takes the place of the message for `error`. */
  notice?: ReactNode
  onSave: (
    body: components['schemas']['ExpenseRequest'],
    receipt: File | undefined,
  ) => void
}

export function ExpenseForm({
  groupId,
  groupCurrency,
  start,
  people,
  shapes,
  isNew,
  hasReceipt = false,
  withProof = [],
  isSaving,
  error,
  notice,
  onSave,
}: ExpenseFormProps) {
  const [draft, setDraft] = useState(start)
  const [receipt, setReceipt] = useState<File>()
  const [found, setFound] = useState<FieldErrors>({})
  const change = (changes: Partial<Draft>) =>
    setDraft((before) => ({ ...before, ...changes }))

  const { currency, paidBy, split } = draft
  const sums = workOut(draft, people)
  const { problem } = sums

  // Not while the payments are being typed, when someone's may be missing.
  const losing =
    sums.total > 0 && problem?.part !== 'payments'
      ? people.filter(
          ({ userId }) => withProof.includes(userId) && !sums.paid.get(userId),
        )
      : []

  const failure = describeSaveError(error, groupCurrency, isNew)
  const wrong: FieldErrors = { ...failure.fields, ...found }

  const categories = useCategories(groupId).data ?? []
  const categoryList = useId()

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    // The message, when no field is to blame.
    form.current
      ?.querySelector<HTMLElement>('[aria-invalid], [role=alert]')
      ?.focus()
  }, [found, error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (problem || isSaving) return
    const missing = findMissing(draft)
    setFound(missing)
    if (Object.keys(missing).length > 0) return
    onSave(toRequest(draft, people, sums), receipt)
  }

  const pickPayers = (next: Draft['paidBy']) =>
    change({
      paidBy: next,
      // Several people often start from the one who was chosen.
      ...(next === 'several' &&
        isEmpty(draft.payments) && {
          payments: { [draft.payer]: toText(sums.total, currency) },
        }),
    })
  const pickSplit = (next: Draft['split']) =>
    change({
      split: next,
      ...(next === 'exact' &&
        isEmpty(draft.shares) && { shares: toTexts(sums.shares, currency) }),
    })

  return (
    <form
      ref={form}
      // Our own checks explain more than the browser's.
      noValidate
      onSubmit={submit}
    >
      <SharesPreview
        draft={draft}
        people={people}
        sums={sums}
        shapes={shapes}
      />
      <div className="flex flex-col gap-9 px-5 pt-7 md:flex-row md:items-start md:gap-10 md:px-10 md:pt-10 md:pb-16 lg:gap-16">
        <div className="flex min-w-0 flex-col gap-7 md:flex-[1.6]">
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
          <Field label="What was it for?" error={wrong.title}>
            {(control) => (
              <Input
                {...control}
                value={draft.title}
                onChange={(event) => change({ title: event.target.value })}
                autoComplete="off"
              />
            )}
          </Field>
          <div className="flex flex-col gap-2">
            <div className="flex items-start gap-4">
              <CurrencySelect
                compact
                value={currency}
                onValueChange={(value) => change({ currency: value })}
                error={wrong.currency}
                className="w-28 shrink-0"
              />
              <AmountField
                value={draft.amount}
                onValueChange={(value) => change({ amount: value })}
                currency={currency}
                error={wrong.amount}
                className="flex-1"
              />
            </div>
            {currency !== groupCurrency && (
              <p className="text-[0.9375rem] text-muted-foreground">
                Converted into {groupCurrency} at that day’s rate when you save.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-4">
            <Field
              label="Date"
              error={wrong.expenseDate}
              className="flex-[1_1_10rem]"
            >
              {(control) => (
                <Input
                  {...control}
                  type="date"
                  value={draft.date}
                  onChange={(event) => change({ date: event.target.value })}
                />
              )}
            </Field>
            <Field
              label="Category"
              optional
              error={wrong.category}
              className="flex-[1_1_10rem]"
            >
              {(control) => (
                <>
                  <Input
                    {...control}
                    list={categoryList}
                    value={draft.category}
                    onChange={(event) =>
                      change({ category: event.target.value })
                    }
                    autoComplete="off"
                  />
                  <datalist id={categoryList}>
                    {categories.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
          </div>
          <Segmented
            legend="Who paid?"
            options={[
              { value: 'one', label: 'One person' },
              { value: 'several', label: 'Several people' },
              { value: 'own', label: 'Each paid their own share' },
            ]}
            value={paidBy}
            onValueChange={pickPayers}
          />
          {paidBy === 'one' && (
            <Field label="Paid by">
              {(control) => (
                <Select
                  {...control}
                  value={draft.payer}
                  onChange={(event) => change({ payer: event.target.value })}
                >
                  {people.map(({ userId, name, left }) => (
                    <option key={userId} value={userId}>
                      {left ? `${name} (left)` : name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          {paidBy === 'several' && (
            <ExactRows
              legend="How much did each person pay? Leave it empty for anyone who didn’t."
              people={people}
              shapes={shapes}
              currency={currency}
              texts={draft.payments}
              onChange={(payments) => change({ payments })}
              total={sums.total}
              problem={problemIn('payments', sums)}
            />
          )}
          {paidBy === 'own' && (
            <p className="bg-settled px-5 py-4 text-[1.0625rem] leading-snug">
              <b className="block font-extrabold">Nobody owes anybody</b>
              Everyone paid their own part, so there’s no payer to pick. Just
              say what each share was.
            </p>
          )}
          {losing.length > 0 && (
            <Notice role="status" tone="problem" className="md:px-5">
              Saving deletes{' '}
              {names.format(
                losing.map(({ name, isYou }) =>
                  isYou ? 'your proof' : `${name}’s proof`,
                ),
              )}{' '}
              of payment, because only people who paid can have one.
            </Notice>
          )}
          <Segmented
            legend={
              paidBy === 'own'
                ? 'What was each person’s share?'
                : 'How is it split?'
            }
            options={[
              { value: 'equal', label: 'Equally' },
              { value: 'exact', label: 'Exact amounts' },
            ]}
            value={split}
            onValueChange={pickSplit}
          />
          {split === 'equal' ? (
            <EqualRows
              people={people}
              shapes={shapes}
              currency={currency}
              included={draft.included}
              onChange={(included) => change({ included })}
              shares={sums.shares}
              problem={problemIn('shares', sums)}
            />
          ) : (
            <ExactRows
              legend="How much of it is each person’s? Leave it empty for anyone it wasn’t for."
              people={people}
              shapes={shapes}
              currency={currency}
              texts={draft.shares}
              onChange={(shares) => change({ shares })}
              total={sums.total}
              problem={problemIn('shares', sums)}
            />
          )}
          <PhotoField
            label="Receipt"
            optional
            photo={receipt}
            onPhotoChange={setReceipt}
            help={`JPEG, PNG or WebP, up to 5 MB${hasReceipt ? '. It replaces the one there is' : ''}`}
          />
          <Field label="Notes" optional error={wrong.notes}>
            {(control) => (
              <Textarea
                {...control}
                rows={2}
                value={draft.notes}
                onChange={(event) => change({ notes: event.target.value })}
                placeholder="Anything the others should know"
              />
            )}
          </Field>
        </div>
        <SavePanel
          draft={draft}
          people={people}
          sums={sums}
          shape={shapes.get(people.find(({ isYou }) => isYou)?.userId ?? '')}
          saveLabel={isNew ? 'Save expense' : 'Save changes'}
          isSaving={isSaving}
        />
      </div>
    </form>
  )
}

const names = new Intl.ListFormat('en-GB', { type: 'conjunction' })

const problemIn = (part: 'payments' | 'shares', { problem }: Sums) =>
  problem?.part === part ? problem : undefined

const isEmpty = (texts: Readonly<Record<string, string>>) =>
  Object.values(texts).every((text) => !text.trim())

const toText = (amount: number, currency: string) =>
  amount ? toAmountText(amount, currency) : ''

const toTexts = (amounts: ReadonlyMap<string, number>, currency: string) =>
  Object.fromEntries(
    [...amounts].map(([userId, amount]) => [userId, toText(amount, currency)]),
  )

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
