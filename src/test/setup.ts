// @ts-expect-error The app's types rightly leave Node out.
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'

import { forgetDecimals, rememberDecimals } from '@/money/decimals'
import { rereadHidden } from '@/money/hidden'
import { currencies } from './data'
import { server } from './server'

// The default of 1 second is too short on a busy machine.
configure({ asyncUtilTimeout: 3000 })

// jsdom has no scrolling, and only complains when asked.
window.scrollTo = () => undefined
window.scrollBy = () => undefined
Element.prototype.scrollIntoView = () => undefined

// jsdom has no media queries. The tests see the app on a computer, unless they
// say otherwise.
window.matchMedia = (media) =>
  Object.assign(new EventTarget(), {
    media,
    matches: media.includes('min-width'),
  }) as MediaQueryList

// Requests go through Node, and Vitest can't yet hand it a file from this
// version of jsdom. Node's own classes need no handing over.
const nodeForm = await new Response(new URLSearchParams()).formData()
const NodeFormData = nodeForm.constructor as typeof FormData
vi.stubGlobal(
  'FormData',
  // React reads the form when submitting it opens another page. Nothing here
  // looks at what it finds, and Node's class refuses an element.
  class extends NodeFormData {
    constructor(_form?: HTMLFormElement) {
      super()
    }
  },
)
vi.stubGlobal('File', NodeFile)
vi.stubGlobal('Blob', NodeBlob)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
// As on a later visit, so that amounts show without waiting.
beforeEach(() => {
  forgetDecimals()
  rememberDecimals(currencies)
  // Its links are on every page, and have tests of their own.
  localStorage.setItem('sidebars', '{"isLeftHidden":true}')
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
  sessionStorage.clear()
  localStorage.clear()
  rereadHidden()
})
afterAll(() => server.close())
