import { lazy, Suspense } from 'react'
import { useParams } from 'react-router'

import { Edge } from './Edge'
import { OverPage } from './OverPage'
import { buttonIds, useSidebars } from './sidebars'
import { SideLoading } from './SideState'
import { useLingering } from './useLingering'

const ID = 'side-sidebar'
const LABEL = 'Activity or balances'

/** In a group: what happened in it, or who owes whom. */
export function RightSidebar() {
  const { id } = useParams()
  const { right, rightWidth } = useSidebars()
  const isOpen = right === 'open'
  const isShown = useLingering(isOpen || undefined)
  if (right === 'none' || !id) return null
  return (
    <>
      {isShown && (
        <aside
          id={ID}
          aria-label={LABEL}
          data-sidebar
          inert={!isOpen}
          className="fixed top-16 right-0 bottom-0 z-10 w-(--right) overflow-clip bg-background [view-transition-name:right-side]"
        >
          <div style={{ width: rightWidth }} className="h-full border-l">
            <Panel groupId={id} />
          </div>
        </aside>
      )}
      {isOpen && (
        <Edge
          side="right"
          label="Width of the activity or balances"
          controls={ID}
        />
      )}
      <OverPage side="right" label={LABEL} buttonId={buttonIds.side}>
        <Panel groupId={id} />
      </OverPage>
    </>
  )
}

/** Its code didn't arrive, which must not take the page along. */
const Missing = () => (
  <p role="alert" className="p-4">
    Couldn’t load this. Reload the page to try again.
  </p>
)

const SidePanel = lazy(() =>
  import('./SidePanel').then(
    (module) => ({ default: module.SidePanel }),
    () => ({ default: Missing }),
  ),
)

function Panel({ groupId }: { groupId: string }) {
  return (
    <Suspense fallback={<SideLoading label="Loading…" />}>
      <SidePanel groupId={groupId} />
    </Suspense>
  )
}
