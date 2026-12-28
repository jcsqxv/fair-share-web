import type { components } from './schema'

type ErrorResponse = components['schemas']['ErrorResponse']
type ErrorDetail = components['schemas']['ErrorDetail']

/** An error answer from the API. Branch on `code`, not on `message`. */
export class ApiError extends Error {
  override name = 'ApiError'
  readonly status: number
  readonly code: string
  readonly details: ErrorDetail[]
  /** Seconds to wait, given with a 429. */
  readonly retryAfter: number | undefined
  /** Finds the request in the API's log. Only when the fault is the API's. */
  readonly reference: string | undefined

  constructor(response: Response, body: unknown) {
    const error = isErrorResponse(body) ? body.error : undefined
    super(error?.message ?? `The request failed (${response.status}).`)
    this.status = response.status
    this.code = error?.code ?? 'UNKNOWN'
    this.details = error?.details ?? []
    const seconds = Number(response.headers.get('Retry-After') ?? NaN)
    this.retryAfter = Number.isFinite(seconds) ? seconds : undefined
    this.reference =
      (response.status >= 500 && response.headers.get('X-Request-Reference')) ||
      undefined
  }
}

// A proxy in front of the API can answer with something else, such as HTML.
function isErrorResponse(body: unknown): body is ErrorResponse {
  return (
    typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof body.error === 'object' &&
    body.error !== null &&
    'code' in body.error
  )
}
