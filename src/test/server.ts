import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { currencies } from './data'

// Pages with amounts ask for the currencies before anything else.
export const server = setupServer(
  http.get('http://api.test/api/v1/currencies/supported', () =>
    HttpResponse.json(currencies),
  ),
  // And every page for the number on the bell.
  http.get('http://api.test/api/v1/notifications/unread-count', () =>
    HttpResponse.json({ count: 0 }),
  ),
)
