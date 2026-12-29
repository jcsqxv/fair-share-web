import { HIDDEN } from './hidden'

/**
 * Four asterisks to see, and "hidden" to hear. The font draws them at the top
 * of a line, so they are moved down to the middle of where a number stands. The
 * line itself stays as tall as it is.
 */
export function Stars() {
  return (
    <>
      <span aria-hidden="true" className="relative top-[0.178em]">
        {HIDDEN}
      </span>
      <span className="sr-only">hidden</span>
    </>
  )
}
