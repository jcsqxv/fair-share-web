import createClient, { type Middleware } from 'openapi-fetch'

import { getSession } from '@/auth/session'
import { expireSession } from '@/auth/signOut'
import { env } from '@/config/env'
import { ApiError } from './errors'
import type { paths } from './schema'

const session: Middleware = {
  async onRequest({ request }) {
    const user = await getSession()
    if (user)
      request.headers.set('Authorization', `Bearer ${user.access_token}`)
    return request
  },
  async onResponse({ request, response }) {
    // Without a token there was no session for the API to refuse.
    if (response.status === 401 && request.headers.has('Authorization'))
      await expireSession()
    return response
  },
}

export const api = createClient<paths>({
  baseUrl: env.apiUrl,
  // Looked up on each call, so that tests can replace it.
  fetch: (request) => globalThis.fetch(request),
})
api.use(session)

/** Resolves to the body of a successful answer, and throws ApiError otherwise. */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call
  if (!response.ok) throw new ApiError(response, error)
  return data as T
}
