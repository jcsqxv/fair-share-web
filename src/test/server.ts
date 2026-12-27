import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { currencies } from './data'

// Pages with amounts ask for it before anything else.
export const server = setupServer(
  http.get('http://api.test/api/v1/currencies/supported', () =>
    HttpResponse.json(currencies),
  ),
)
