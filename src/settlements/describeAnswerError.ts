import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'

/** Puts an answer to a payment that wasn't saved into words. */
export function describeAnswerError(
  error: Error | null,
  /** Whether the payment, as it stands now, still takes that answer. */
  isStillPossible: boolean,
): { general?: string; reason?: string } {
  if (!error) return {}
  if (!(error instanceof ApiError) || error.status >= 500) {
    // If not, the page shows that it was saved after all.
    return isStillPossible
      ? { general: 'We can’t tell whether that was saved. Try again.' }
      : {}
  }
  switch (error.code) {
    case 'EDIT_CONFLICT':
      return {
        general:
          'This payment changed in the meantime. Here is how it stands now.',
      }
    case 'INVALID_STATE_TRANSITION':
      return {
        general:
          'This was already answered, cancelled or closed. Here is how it stands now.',
      }
    case 'FORMER_MEMBER_BALANCE':
      return {
        general:
          'Whoever paid this has left the group, so it can’t count any more.',
      }
    case 'ARCHIVED_GROUP':
      return {
        general: 'This group has been archived, so nothing in it can change.',
      }
  }
  const { fields, general } = formErrors(error, ['reason'])
  return {
    ...(fields.reason && { reason: fields.reason }),
    ...(general.length > 0 && { general: general.join(' ') }),
  }
}
