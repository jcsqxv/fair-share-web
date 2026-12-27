// @ts-expect-error The app's types rightly leave Node out.
import { File as NodeFile } from 'node:buffer'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'

import { server } from './server'

// The default of 1 second is too short on a busy machine.
configure({ asyncUtilTimeout: 3000 })

// jsdom has no scrolling, and only complains when asked.
window.scrollTo = () => undefined
Element.prototype.scrollIntoView = () => undefined

// Requests go through Node, and Vitest can't yet hand it a file from this
// version of jsdom. Node's own classes need no handing over.
const nodeForm = await new Response(new URLSearchParams()).formData()
vi.stubGlobal('FormData', nodeForm.constructor)
vi.stubGlobal('File', NodeFile)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  sessionStorage.clear()
})
afterAll(() => server.close())
