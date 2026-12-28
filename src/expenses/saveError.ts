import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'

export const fields = [
  'title',
  'amount',
  'currency',
  'expenseDate',
  'startDate',
  'endDate',
  'category',
  'notes',
] as const

export type FieldErrors = Partial<Record<(typeof fields)[number], string>>

/** Puts a failed save into words, for a field or for above the form. */
export function describeSaveError(
  error: Error | null,
  groupCurrency: string,
  isNew: boolean,
): { fields: FieldErrors; general: string } {
  const say = (general: string) => ({ fields: {}, general })
  if (!error) return say('')
  if (error instanceof ApiError) {
    if (error.status === 503) {
      return say(
        `We couldn’t get the exchange rate, so nothing was saved. Try again in a few minutes, or enter the amount in ${groupCurrency}.`,
      )
    }
    if (error.code === 'EDIT_CONFLICT') {
      return say('Someone changed this while you were editing.')
    }
    // The API's own words for these have an id or raw numbers in them.
    if (error.code === 'ARCHIVED_GROUP') {
      return say('This group has been archived, so nothing can be saved in it.')
    }
    if (error.code === 'EXPENSE_NOT_FOUND') {
      return say('This expense has been deleted, so it can’t be changed.')
    }
    if (error.code === 'SPLIT_AMOUNT_MISMATCH') {
      return say('The shares don’t add up to the amount.')
    }
    // Someone left while the form was open.
    if (/ not an active member /.test(error.message)) {
      return say(
        'Someone on it isn’t in the group any more. Reload the page to go on without them.',
      )
    }
    if (error.status < 500) {
      const { fields: found, general } = formErrors(error, fields)
      return { fields: found, general: general.join(' ') }
    }
  }
  return say(
    `We can’t tell whether it was saved. Save it again to be sure.${isNew ? ' It won’t be added twice.' : ''}`,
  )
}
