import { useRef } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useLocation, useNavigate } from 'react-router'

import { useGroups } from '@/groups/useGroups'
import { GroupLinks } from './GroupLinks'

/** Marks the step in the browser's history that the list is open on. */
const OPEN = { choosesGroup: true }

/**
 * A group's name on a phone, which opens the person's other groups. The list is
 * a step in the browser's history, so that the phone's back button closes it.
 */
export function GroupSwitcher({ id, name }: { id: string; name: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const count = useGroups().data?.length ?? 0
  const button = useRef<HTMLButtonElement>(null)
  const state: unknown = location.state
  const isOpen =
    typeof state === 'object' && state !== null && 'choosesGroup' in state

  if (count < 2 && !isOpen) return name
  const tab = location.pathname.replace(/\/$/, '').slice(`/groups/${id}`.length)
  const close = () => void navigate(-1)
  return (
    <Dialog.Root open={isOpen} onOpenChange={(opens) => !opens && close()}>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="-my-1 inline cursor-pointer py-1 text-left"
        onClick={() =>
          void navigate(
            { pathname: location.pathname, search: location.search },
            { state: OPEN, preventScrollReset: true },
          )
        }
      >
        {name}
        <ChevronDownIcon
          aria-hidden="true"
          strokeWidth={2.5}
          className="ml-2 inline size-6 align-[0.02em]"
        />
      </button>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-dark bg-[rgb(16_16_19/55%)]" />
        <Dialog.Content
          aria-describedby={undefined}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            // Not the search, which would bring up the keyboard.
            event.preventDefault()
            ;(event.currentTarget as HTMLElement).focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            // Another group's page takes the focus itself.
            const { activeElement } = document
            if (!activeElement || activeElement === document.body)
              button.current?.focus({ preventScroll: true })
          }}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] animate-over-[0_100%] flex-col border-t border-ink bg-popover pb-[env(safe-area-inset-bottom)] text-popover-foreground outline-none"
        >
          <Dialog.Title className="px-5 pt-5 pb-4 text-2xl leading-tight">
            Your groups
          </Dialog.Title>
          <GroupLinks
            groupId={id}
            look="phone"
            // The settings of one group say nothing about another's.
            tab={tab === '/settings' ? '' : tab}
            onChoose={(isSame) => {
              if (isSame) close()
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
