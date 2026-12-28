import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Does what the browser does when the person goes to another tab. */
export function leaveTab() {
  const state = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  state.mockRestore()
}
