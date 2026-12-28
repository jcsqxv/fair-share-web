import type { RefObject } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router'

import { isSigningOut } from '@/auth/signOut'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

type AskBeforeLeavingProps = {
  /** Whether the form holds anything that would be lost. */
  isChanged: boolean
  /**
   * Set once it's saved. A ref, as the page is left before it renders again.
   */
  saved?: RefObject<boolean>
}

/**
 * Stops a form with changes from being left without a word. A reload or closing
 * the tab gets the browser's own question.
 */
export function AskBeforeLeaving({ isChanged, saved }: AskBeforeLeavingProps) {
  const wouldLose = () => isChanged && !saved?.current && !isSigningOut()
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      wouldLose() &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )
  useBeforeUnload((event) => {
    if (wouldLose()) event.preventDefault()
  })
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="Leave without saving?"
      description="Your changes will be lost."
      confirmLabel="Leave"
      dismissLabel="Keep editing"
      destructive
      onConfirm={() => blocker.proceed?.()}
      onDismiss={() => blocker.reset?.()}
    />
  )
}
