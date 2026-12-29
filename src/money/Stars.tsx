import { HIDDEN } from './hidden'

/** Four asterisks to see, and "hidden" to hear. */
export function Stars() {
  return (
    <>
      <span aria-hidden="true">{HIDDEN}</span>
      <span className="sr-only">hidden</span>
    </>
  )
}
