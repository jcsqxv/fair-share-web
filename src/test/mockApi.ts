import { http, HttpResponse } from 'msw'

import type { paths } from '@/api/schema'
import { errorResponse, type MockError } from './errors'
import { server } from './server'

type GetBody<Path extends keyof paths> = paths[Path] extends {
  get: { responses: { 200: { content: { 'application/json': infer Body } } } }
}
  ? Body
  : never

type PostBody<Path extends keyof paths> = paths[Path] extends {
  post: { responses: infer Responses }
}
  ? Responses[keyof Responses & (200 | 201 | 202)] extends {
      content: { 'application/json': infer Body }
    }
    ? Body
    : never
  : never

/** A request as it arrived. */
type Sent = { path: string; body: unknown; key: string | null }

type PostPath = {
  [Path in keyof paths]: [PostBody<Path>] extends [never] ? never : Path
}[keyof paths]

type GetPath = {
  [Path in keyof paths]: [GetBody<Path>] extends [never] ? never : Path
}[keyof paths]

// "/groups/{groupId}" in the API's description is "/groups/:groupId" to msw.
const address = (path: string) =>
  `http://api.test${path.replace(/\{(\w+)\}/g, ':$1')}`

/**
 * Answers a GET, for any id. The body has to be what the API sends there. Give a
 * function to answer by the address, such as for a page of a list.
 */
export function mockGet<Path extends GetPath>(
  path: Path,
  body: NoInfer<GetBody<Path>> | ((url: URL) => NoInfer<GetBody<Path>>),
) {
  server.use(
    http.get(address(path), ({ request }) =>
      HttpResponse.json<object>(
        typeof body === 'function'
          ? (body as (url: URL) => object)(new URL(request.url))
          : (body as object),
      ),
    ),
  )
}

export function mockGetError(path: GetPath, error: MockError) {
  server.use(http.get(address(path), () => errorResponse(error)))
}

/**
 * Answers a POST with a body the API sends there, an error or no answer at all.
 * Gives back the requests as they arrive.
 */
export function mockPost<Path extends PostPath>(
  path: Path,
  answer: NoInfer<PostBody<Path>> | MockError | 'no connection',
): Sent[] {
  const sent: Sent[] = []
  server.use(
    http.post(address(path), async ({ request }) => {
      const text = await request.text()
      sent.push({
        path: new URL(request.url).pathname,
        body: readBody(request, text),
        key: request.headers.get('Idempotency-Key'),
      })
      if (answer === 'no connection') return HttpResponse.error()
      return isError(answer)
        ? errorResponse(answer)
        : HttpResponse.json(answer as object)
    }),
  )
  return sent
}

/** JSON as it is, and a form as the content type of each of its parts. */
function readBody(request: Request, text: string): unknown {
  if (!text) return undefined
  const isForm = request.headers.get('Content-Type')?.startsWith('multipart/')
  if (!isForm) return JSON.parse(text)
  const parts = text.matchAll(/name="(\w+)"[^\n]*\n(?:Content-Type: (\S+))?/g)
  return Object.fromEntries([...parts].map(([, name, type]) => [name, type]))
}

const isError = (answer: unknown): answer is MockError =>
  typeof answer === 'object' && answer !== null && 'details' in answer
