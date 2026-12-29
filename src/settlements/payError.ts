import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import { PhotoRefused } from '@/components/shrinkPhoto'

const fields = ['amount', 'proofReference', 'settledAt', 'note'] as const

export type PayProblem = {
  fields: Partial<Record<(typeof fields)[number], string>>
  /** For above the form. */
  general: string
  /** Whether sending the same again could work. */
  canRetry?: boolean
  /** The most that can be paid now, when it was more than that. */
  maximum?: number
  /** Something was already recorded, so there's a payment to look at. */
  isRecorded?: boolean
}

/** Puts a payment that wasn't recorded into words. */
export function describePayError(
  error: Error | null,
  name: string,
): PayProblem {
  const say = (general: string, more: Partial<PayProblem> = {}) => ({
    fields: {},
    general,
    ...more,
  })
  if (!error) return say('')
  if (error instanceof PhotoRefused) {
    return { fields: { proofReference: error.message }, general: '' }
  }
  if (!(error instanceof ApiError) || error.status >= 500) {
    return say(
      'We can’t tell whether that was saved. Nothing you typed is lost, and trying again won’t record it twice.',
      { canRetry: true },
    )
  }
  switch (error.code) {
    case 'SETTLEMENT_EXCEEDS_BALANCE': {
      const maximum = Number(
        error.details.find(({ field }) => field === 'maximum')?.message ?? NaN,
      )
      // The API's own message has the amount in minor units.
      return Number.isInteger(maximum)
        ? say('', { maximum })
        : say('That’s more than you can pay now.')
    }
    case 'EDIT_CONFLICT':
      return say(
        'This payment changed in the meantime. Here is how it stands now, and nothing you typed is lost.',
        { canRetry: true },
      )
    case 'INVALID_STATE_TRANSITION':
      return say(
        `${name} has just confirmed your earlier payment. If this is another one, record it again.`,
        { canRetry: true },
      )
    case 'FORMER_MEMBER_BALANCE':
      return say(`${name} has left the group, so this can’t count any more.`)
    case 'PENDING_SETTLEMENT':
      return say(
        `You already have a payment to ${name} waiting for an answer.`,
        { isRecorded: true },
      )
    case 'IDEMPOTENCY_KEY_REUSED':
      return say(
        `An earlier version of this was recorded, so look at that before you pay ${name} again.`,
        { isRecorded: true },
      )
    case 'FILE_TOO_LARGE':
      return {
        fields: {
          proofReference:
            'That photo is too big. Use a JPEG, PNG or WebP of up to 5 MB.',
        },
        general: '',
      }
    case 'UNSUPPORTED_MEDIA_TYPE':
      return {
        fields: {
          proofReference: 'Can’t use that photo. Use a JPEG, PNG or WebP.',
        },
        general: '',
      }
    case 'ARCHIVED_GROUP':
      return say(
        'This group has been archived, so nothing can be recorded in it.',
      )
    case 'RATE_LIMITED':
      return say(error.message, { canRetry: true })
  }
  const { fields: found, general } = formErrors(error, fields)
  return { fields: found, general: general.join(' ') }
}
