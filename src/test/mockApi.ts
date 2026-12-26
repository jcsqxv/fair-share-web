import { http, HttpResponse } from 'msw'

import type { paths } from '@/api/schema'
import { errorResponse, type MockError } from './errors'
import { server } from './server'

type GetBody<Path extends keyof paths> = paths[Path] extends {
  get: { responses: { 200: { content: { 'application/json': infer Body } } } }
}
  ? Body
  : never

type GetPath = {
  [Path in keyof paths]: [GetBody<Path>] extends [never] ? never : Path
}[keyof paths]

// "/groups/{groupId}" in the API's description is "/groups/:groupId" to msw.
const address = (path: string) =>
  `http://api.test${path.replace(/\{(\w+)\}/g, ':$1')}`

/** Answers a GET, for any id. The body has to be what the API sends there. */
export function mockGet<Path extends GetPath>(
  path: Path,
  body: NoInfer<GetBody<Path>> & object,
) {
  server.use(http.get(address(path), () => HttpResponse.json<object>(body)))
}

export function mockGetError(path: GetPath, error: MockError) {
  server.use(http.get(address(path), () => errorResponse(error)))
}
