import { ApiError } from '@/api/errors'

/** An error as the API sends it. */
export function apiError(
  status: number,
  code: string,
  {
    message = 'Refused',
    details = [],
    retryAfter,
  }: {
    message?: string
    details?: ApiError['details']
    retryAfter?: number
  } = {},
): ApiError {
  const headers = retryAfter ? { 'Retry-After': String(retryAfter) } : undefined
  return new ApiError(new Response(null, { status, headers }), {
    error: { code, message, details },
  })
}
