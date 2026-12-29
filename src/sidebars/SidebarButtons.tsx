import { PanelLeftIcon, PanelRightIcon } from 'lucide-react'

import { buttonIds, useSidebars } from './sidebars'

const look =
  'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center hover:bg-settled aria-expanded:bg-muted aria-expanded:hover:bg-settled'

/** At the far left of the bar: hides the groups, or brings them back. */
export function GroupsButton() {
  const { left, toggle } = useSidebars()
  if (left === 'none') return null
  const isShown = left !== 'hidden'
  return (
    <button
      type="button"
      id={buttonIds.groups}
      aria-label="Groups"
      aria-expanded={isShown}
      data-tip={isShown ? 'Hide your groups' : 'Show your groups'}
      className={look}
      onClick={() => toggle('left')}
    >
      <PanelLeftIcon aria-hidden="true" className="size-5" />
    </button>
  )
}

/** At the far right, in a group: the same for its activity or balances. */
export function SideButton() {
  const { right, over, toggle } = useSidebars()
  if (right === 'none') return null
  const isShown = right === 'open' || over === 'right'
  return (
    <button
      type="button"
      id={buttonIds.side}
      aria-label="Activity or balances"
      aria-expanded={isShown}
      data-tip={isShown ? 'Hide this side' : 'Show activity or balances'}
      className={look}
      onClick={() => toggle('right')}
    >
      <PanelRightIcon aria-hidden="true" className="size-5" />
    </button>
  )
}
