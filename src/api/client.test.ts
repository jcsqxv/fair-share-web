import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import { server } from '@/test/server'
import { testUser } from '@/test/user'
import { api, unwrap } from './client'
import { ApiError } from './errors'

const url = 'http://api.test/api/v1/account'
const getAccount = () => unwrap(api.GET('/api/v1/account'))

afterEach(() => vi.restoreAllMocks())

describe('api client', () => {
  it('sends the access token', async () => {
    await userManager.storeUser(testUser('token'))
    let sent: string | null = null
    server.use(
      http.get(url, ({ request }) => {
        sent = request.headers.get('Authorization')
        return HttpResponse.json({ displayName: 'Ama' })
      }),
    )

    await expect(getAccount()).resolves.toMatchObject({ displayName: 'Ama' })
    expect(sent).toBe('Bearer token')
  })

  it('renews an expired token once for calls made together', async () => {
    await userManager.storeUser(testUser('old', -10))
    const renew = vi
      .spyOn(userManager, 'signinSilent')
      .mockResolvedValue(testUser('new'))
    const sent: (string | null)[] = []
    server.use(
      http.get(url, ({ request }) => {
        sent.push(request.headers.get('Authorization'))
        return HttpResponse.json({})
      }),
    )

    await Promise.all([getAccount(), getAccount()])

    expect(renew).toHaveBeenCalledTimes(1)
    expect(sent).toEqual(['Bearer new', 'Bearer new'])
  })

  it('forgets the session on a 401', async () => {
    await userManager.storeUser(testUser('refused'))
    server.use(
      http.get(url, () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'No', details: [] } },
          { status: 401 },
        ),
      ),
    )

    await expect(getAccount()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(await userManager.getUser()).toBeNull()
  })

  it('throws the code, details and wait time of an error', async () => {
    const details = [{ message: 'Slow down' }]
    server.use(
      http.get(url, () =>
        HttpResponse.json(
          { error: { code: 'RATE_LIMITED', message: 'Wait', details } },
          { status: 429, headers: { 'Retry-After': '7' } },
        ),
      ),
    )

    const error = await getAccount().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      details,
      retryAfter: 7,
    })
  })

  it('copes with an error that is not from the API', async () => {
    server.use(
      http.get(url, () => new HttpResponse('<h1>Bad</h1>', { status: 502 })),
    )
    await expect(getAccount()).rejects.toMatchObject({
      status: 502,
      code: 'UNKNOWN',
      retryAfter: undefined,
    })
  })

  it.each([
    [500, '7KQ2-MX9D', '7KQ2-MX9D'],
    [503, '7KQ2-MX9D', '7KQ2-MX9D'],
    [500, undefined, undefined],
    [409, '7KQ2-MX9D', undefined],
  ])(
    'keeps the reference of a %i with the header %s',
    async (status, header, reference) => {
      server.use(
        http.get(
          url,
          () =>
            new HttpResponse(null, {
              status,
              headers: header ? { 'X-Request-Reference': header } : undefined,
            }),
        ),
      )
      await expect(getAccount()).rejects.toMatchObject({ status, reference })
    },
  )
})
