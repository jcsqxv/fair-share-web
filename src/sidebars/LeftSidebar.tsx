import { useParams } from 'react-router'
import { ChevronsLeftIcon, ChevronsRightIcon } from 'lucide-react'

import { COLLAPSED } from './arrange'
import { Edge } from './Edge'
import { GroupsPanel } from './GroupsPanel'
import { OverPage } from './OverPage'
import { buttonIds, useSidebars } from './sidebars'
import { useLingering } from './useLingering'

const ID = 'groups-sidebar'
const LABEL = 'Your groups'

/** The person's groups, beside every page. */
export function LeftSidebar() {
  const { id } = useParams()
  const { left, leftWidth, collapse, closeOver } = useSidebars()
  const state = left === 'open' || left === 'collapsed' ? left : undefined
  const shown = useLingering(state)
  if (left === 'none' || !shown) return null
  const isOpen = shown === 'open'
  return (
    <>
      <nav
        id={ID}
        aria-label={LABEL}
        data-sidebar
        // On its way out, it's only there to be seen.
        inert={!state}
        className="fixed top-16 bottom-0 left-0 z-10 w-(--left) overflow-clip bg-background [view-transition-name:left-side]"
      >
        <div
          style={{ width: isOpen ? leftWidth : COLLAPSED }}
          className="flex h-full flex-col border-r"
        >
          <button
            type="button"
            className="sr-only focus:not-sr-only focus:min-h-11 focus:px-3 focus:text-left focus:underline focus:-outline-offset-3"
            onClick={() => document.querySelector('main')?.focus()}
          >
            {isOpen ? 'Skip your groups' : 'Skip'}
          </button>
          <GroupsPanel groupId={id} isOpen={isOpen} />
          <CollapseButton
            id={buttonIds.collapse}
            isOpen={isOpen}
            onClick={() => collapse(isOpen)}
          />
        </div>
      </nav>
      {left === 'open' && (
        <Edge side="left" label="Width of your groups" controls={ID} />
      )}
      <OverPage side="left" label={LABEL} buttonId={buttonIds.collapse}>
        {/* Named here too, as the dialog is outside the one above. */}
        <nav aria-label={LABEL} className="flex h-full flex-col">
          <GroupsPanel groupId={id} isOpen />
          <CollapseButton isOpen onClick={closeOver} />
        </nav>
      </OverPage>
    </>
  )
}

type CollapseButtonProps = {
  id?: string
  isOpen: boolean
  onClick: () => void
}

function CollapseButton({ id, isOpen, onClick }: CollapseButtonProps) {
  return (
    <button
      type="button"
      id={id}
      aria-label={isOpen ? undefined : 'Expand'}
      data-tip={isOpen ? undefined : 'Expand'}
      data-tip-side="right"
      onClick={onClick}
      className={`flex min-h-12 shrink-0 cursor-pointer items-center gap-3 border-t text-muted-foreground -outline-offset-3 hover:bg-muted hover:text-ink ${isOpen ? 'px-4.5' : 'justify-center'}`}
    >
      {isOpen ? (
        <>
          <ChevronsLeftIcon aria-hidden="true" className="size-5" />
          Collapse
        </>
      ) : (
        <ChevronsRightIcon aria-hidden="true" className="size-5" />
      )}
    </button>
  )
}
