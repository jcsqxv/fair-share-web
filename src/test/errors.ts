import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'

export type MockError = components['schemas']['ErrorBody'] & {
  status: number
  retryAfter?: number
  reference?: string
}

/** Errors with the codes and wording of the API. */
export const errors = {
  unauthorized: {
    status: 401,
    code: 'UNAUTHORIZED',
    message: 'Authentication required',
    details: [],
  },
  accessDenied: {
    status: 403,
    code: 'ACCESS_DENIED',
    message: 'Access denied',
    details: [],
  },
  notFound: {
    status: 404,
    code: 'EXPENSE_NOT_FOUND',
    message: 'Expense with ID 55555555-5555-4555-8555-555555555555 not found',
    details: [],
  },
  fileTooLarge: {
    status: 413,
    code: 'FILE_TOO_LARGE',
    message: 'File too large',
    details: [],
  },
  unsupportedFile: {
    status: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
    message: 'Only jpg, png and webp files are supported',
    details: [],
  },
  keyReused: {
    status: 422,
    code: 'IDEMPOTENCY_KEY_REUSED',
    message:
      'This Idempotency-Key was already used with a different request. Send a new key for a new request.',
    details: [],
  },
  rateLimited: {
    status: 429,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Try again in 12 seconds.',
    details: [],
    retryAfter: 12,
  },
  serverError: {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred.',
    details: [],
    reference: '7KQ2-MX9D',
  },
  unavailable: {
    status: 503,
    code: 'SERVICE_UNAVAILABLE',
    message: 'Exchange rates are temporarily unavailable.',
    details: [],
  },
  phoneNumberRequired: {
    status: 400,
    code: 'PHONE_NUMBER_REQUIRED',
    message: 'Add a phone number to your account first.',
    details: [],
  },
  paymentDetailsLimit: {
    status: 400,
    code: 'PAYMENT_DETAILS_LIMIT_REACHED',
    message:
      'You can have at most 5 payment details. Remove one to add another.',
    details: [],
  },
  archived: {
    status: 400,
    code: 'ARCHIVED_GROUP',
    message:
      'Group with ID 11111111-1111-4111-8111-111111111111 is archived and cannot be modified',
    details: [],
  },
  expenseGone: {
    status: 404,
    code: 'EXPENSE_NOT_FOUND',
    message: 'Expense with ID 88888888-8888-4888-8888-888888888888 not found',
    details: [],
  },
  editConflict: {
    status: 409,
    code: 'EDIT_CONFLICT',
    message:
      'This expense has changed since you opened it. Open it again before editing it.',
    details: [],
  },
  paymentChanged: {
    status: 409,
    code: 'EDIT_CONFLICT',
    message:
      'This payment has changed since you opened it. Open it again before confirming it.',
    details: [],
  },
  recurringEnded: {
    status: 400,
    code: 'INVALID_STATE_TRANSITION',
    message: "This recurring expense has ended, so it can't be changed.",
    details: [],
  },
  formerMember: {
    status: 400,
    code: 'BUSINESS_RULE_VIOLATION',
    message:
      "This expense can't be edited because it would change the balance of Yaw Darko, who is no longer in the group.",
    details: [],
  },
  formerMemberBalance: {
    status: 400,
    code: 'FORMER_MEMBER_BALANCE',
    message:
      "This expense can't be restored because it would change the balance of Yaw Darko, who is no longer in the group.",
    details: [],
  },
  photoLimit: {
    status: 400,
    code: 'PHOTO_LIMIT_REACHED',
    message: 'An expense can have at most 5 photos. Remove one to add another.',
    details: [{ field: 'maximum', message: '5' }],
  },
  photoGone: {
    status: 404,
    code: 'PHOTO_NOT_FOUND',
    message:
      'Photo with ID 99999999-9999-4999-8999-999999999999 not found on this expense',
    details: [],
  },
  exceedsBalance: {
    status: 400,
    code: 'SETTLEMENT_EXCEEDS_BALANCE',
    message:
      "A settlement can't be more than the payer owes or the recipient is owed. The most you can settle now is 5000.",
    details: [{ field: 'maximum', message: '5000' }],
  },
  pendingSettlement: {
    status: 409,
    code: 'PENDING_SETTLEMENT',
    message:
      'You already have a pending settlement with Kofi Mensah in this group. Wait for it to be confirmed or cancel it.',
    details: [],
  },
  alreadyAnswered: {
    status: 400,
    code: 'INVALID_STATE_TRANSITION',
    message: 'This settlement is confirmed, so it is no longer pending.',
    details: [],
  },
  inviteNotFound: {
    status: 404,
    code: 'INVITE_NOT_FOUND',
    message: 'This invite link is not valid.',
    details: [],
  },
  inviteExpired: {
    status: 400,
    code: 'INVALID_INVITE',
    message: 'This invite link has expired.',
    details: [],
  },
  alreadyMember: {
    status: 409,
    code: 'MEMBER_ALREADY_EXISTS',
    message:
      'Group member with ID 22222222-2222-4222-8222-222222222222 already exists',
    details: [],
  },
  groupFull: {
    status: 409,
    code: 'GROUP_FULL',
    message: 'This group is full. A group can have up to 30 people.',
    details: [],
  },
  groupLimit: {
    status: 409,
    code: 'GROUP_LIMIT_REACHED',
    message:
      "You're in 50 groups, which is the most. Leave or archive one first.",
    details: [],
  },
  approvalGroupFull: {
    status: 409,
    code: 'APPROVAL_GROUP_FULL',
    message:
      'The group is full. Someone has to leave before Jude Addo can join.',
    details: [],
  },
  memberGroupLimit: {
    status: 409,
    code: 'MEMBER_GROUP_LIMIT_REACHED',
    message: "Jude Addo can't join another group right now.",
    details: [],
  },
  unsettledBalance: {
    status: 400,
    code: 'UNSETTLED_BALANCE',
    message: 'Member has an unsettled balance of -9000',
    details: [],
  },
  pendingSettlements: {
    status: 400,
    code: 'PENDING_SETTLEMENTS',
    message: 'This member has 1 pending settlement.',
    details: [],
  },
  alreadyDecided: {
    status: 400,
    code: 'INVALID_STATE_TRANSITION',
    message: 'This join request was already approved.',
    details: [],
  },
} satisfies Record<string, MockError>

/** The error as the API sends it. */
export function errorResponse(error: MockError): Response {
  const { status, retryAfter, reference, ...body } = error
  const headers = new Headers()
  if (retryAfter) headers.set('Retry-After', String(retryAfter))
  if (reference) headers.set('X-Request-Reference', reference)
  return Response.json({ error: body }, { status, headers })
}

/** The error as `unwrap` throws it. */
export function apiError(error: MockError): ApiError {
  const { status: _, retryAfter: __, reference: ___, ...body } = error
  return new ApiError(errorResponse(error), { error: body })
}
