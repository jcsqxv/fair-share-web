import { http, HttpResponse } from 'msw'

import type { paths } from '@/api/schema'
import { errorResponse, type MockError } from './errors'
import { server } from './server'

type GetBody<Path extends keyof paths> = paths[Path] extends {
  get: { responses: { 200: { content: { 'application/json': infer Body } } } }
}
  ? Body
  : never

type SendMethod = 'post' | 'put' | 'patch' | 'delete'

type SendBody<Path extends keyof paths, Method extends SendMethod> =
  paths[Path] extends Record<Method, { responses: infer Responses }>
    ? Responses[keyof Responses & (200 | 201 | 202)] extends {
        content: { 'application/json': infer Body }
      }
      ? Body
      : never
    : never

/** A request as it arrived. */
type Sent = { path: string; body: unknown; key: string | null }

type SendPath<Method extends SendMethod> = {
  [Path in keyof paths]: [SendBody<Path, Method>] extends [never] ? never : Path
}[keyof paths]

type DeletePath = {
  [Path in keyof paths]: paths[Path] extends {
    delete: { responses: { 204: object } }
  }
    ? Path
    : never
}[keyof paths]

type ActionPath = {
  [Path in keyof paths]: paths[Path] extends {
    post: { responses: { 204: object } }
  }
    ? Path
    : never
}[keyof paths]

type PutActionPath = {
  [Path in keyof paths]: paths[Path] extends {
    put: { responses: { 204: object } }
  }
    ? Path
    : never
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
    http.get(address(path), ({ request }) => {
      const url = new URL(request.url)
      // Not an expense's id. Without an answer, the next handler gets a turn.
      if (path.endsWith('}') && url.pathname.endsWith('/categories')) return
      return HttpResponse.json<object>(
        typeof body === 'function'
          ? (body as (url: URL) => object)(url)
          : (body as object),
      )
    }),
  )
}

export function mockGetError(path: GetPath, error: MockError) {
  server.use(http.get(address(path), () => errorResponse(error)))
}

/**
 * Answers a POST with a body the API sends there, an error or no answer at all.
 * A list answers one request after the other, and its last one the rest. Gives back the requests as they arrive.
 */
export const mockPost = <Path extends SendPath<'post'>>(
  path: Path,
  answer: PostAnswer<Path> | readonly PostAnswer<Path>[],
) => mockSend('post', path, answer)

type PostAnswer<Path extends SendPath<'post'>> =
  NoInfer<SendBody<Path, 'post'>> | MockError | 'no connection'

/** The same for a PUT. */
export const mockPut = <Path extends SendPath<'put'>>(
  path: Path,
  answer: PutAnswer<Path> | readonly PutAnswer<Path>[],
) => mockSend('put', path, answer)

type PutAnswer<Path extends SendPath<'put'>> =
  NoInfer<SendBody<Path, 'put'>> | MockError | 'no connection'

/** The same for a PATCH. */
export const mockPatch = <Path extends SendPath<'patch'>>(
  path: Path,
  answer: NoInfer<SendBody<Path, 'patch'>> | MockError | 'no connection',
) => mockSend('patch', path, answer)

/** The same for a POST the API answers without a body. */
export const mockAction = (
  path: ActionPath,
  answer: 'done' | MockError | 'no connection',
) => mockSend('post', path, answer)

/** The same for a PUT the API answers without a body. */
export const mockPutAction = (
  path: PutActionPath,
  answer: 'done' | MockError | 'no connection',
) => mockSend('put', path, answer)

/** The same for a DELETE, which the API answers without a body. */
export const mockDelete = (
  path: DeletePath,
  answer: 'deleted' | MockError | 'no connection',
) => mockSend('delete', path, answer)

/** Answers the deletion of the account, which comes with a body. */
export const mockDeleteAccount = (
  answer: SendBody<'/api/v1/account', 'delete'> | MockError | 'no connection',
) => mockSend('delete', '/api/v1/account', answer)

function mockSend(method: SendMethod, path: string, answers: unknown): Sent[] {
  const sent: Sent[] = []
  server.use(
    http[method](address(path), async ({ request }) => {
      const text = await request.text()
      sent.push({
        path: new URL(request.url).pathname,
        body: readBody(request, text),
        key: request.headers.get('Idempotency-Key'),
      })
      const answer = Array.isArray(answers)
        ? answers[Math.min(sent.length, answers.length) - 1]
        : answers
      if (answer === 'no connection') return HttpResponse.error()
      if (answer === 'deleted' || answer === 'done')
        return new HttpResponse(null, { status: 204 })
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
