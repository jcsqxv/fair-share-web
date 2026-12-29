import { Fragment, type ReactNode } from 'react'

import { areHidden, HIDDEN } from './hidden'
import { Stars } from './Stars'

/**
 * A text with its hidden amounts as they're to be shown and read out. Anything
 * that isn't text stays as it is.
 */
export function heard(node: ReactNode): ReactNode {
  if (!areHidden()) return node
  if (Array.isArray(node)) {
    return node.map((one: ReactNode, i) => (
      <Fragment key={i}>{heard(one)}</Fragment>
    ))
  }
  if (typeof node !== 'string' || !node.includes(HIDDEN)) return node
  return node.split(HIDDEN).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <Stars />}
      {part}
    </Fragment>
  ))
}
