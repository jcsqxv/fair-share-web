import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import { usePlace } from '@/app/place'
import { useIsWide } from '@/app/useIsWide'
import { clearSides, useIsAlone } from '@/components/alone'
import { arrange, COLLAPSED, type Side } from './arrange'
import { readChoices, saveChoices, type Choices } from './choices'
import { SidebarsContext } from './sidebars'

/** How long one takes to open or close. The same as in index.css. */
export const MOVES = 200

// Up to 1100 px they lie over the page. The same as in index.html.
const roomy = () => window.matchMedia('(min-width: 68.8125rem)')

function subscribe(listener: () => void) {
  const query = roomy()
  query.addEventListener('change', listener)
  window.addEventListener('resize', listener)
  return () => {
    query.removeEventListener('change', listener)
    window.removeEventListener('resize', listener)
  }
}

/** Decides what shows beside the page, and tells the stylesheet its width. */
export function SidebarsProvider({ children }: { children: ReactNode }) {
  const { groupId, isTour, isAlone } = usePlace()
  const isWide = useIsWide()
  const hasMessage = useIsAlone()
  const isBeside = useSyncExternalStore(subscribe, () => roomy().matches)
  const width = useSyncExternalStore(subscribe, () => window.innerWidth)
  const [choices, setChoices] = useState(readChoices)
  const [chosenOver, setOver] = useState<Side>()

  const space = {
    width,
    hasSidebars: isWide && !isTour && !isAlone && !hasMessage,
    isBeside,
    isInGroup: groupId !== undefined,
  }
  const now = arrange(choices, space)
  // Only while there is no room beside the page, or it would come back later.
  const canLieOver =
    chosenOver === 'left'
      ? now.left === 'collapsed' && !now.canOpenLeft
      : now.right !== 'none' && !isBeside
  if (chosenOver && !canLieOver) setOver(undefined)
  const over = canLieOver ? chosenOver : undefined

  const hasSidebars = now.left !== 'none'
  const left =
    now.left === 'open'
      ? now.leftWidth
      : now.left === 'collapsed'
        ? COLLAPSED
        : 0
  const right = now.right === 'open' ? now.rightWidth : 0
  useLayoutEffect(() => {
    const { style, dataset } = document.documentElement
    style.setProperty('--left', `${left}px`)
    style.setProperty('--right', `${right}px`)
    if (hasSidebars) dataset.sidebars = ''
    else delete dataset.sidebars
  }, [hasSidebars, left, right])
  useLayoutEffect(() => clearSides, [])

  const choose = (changed: Partial<Choices>) => {
    setChoices((before) => ({ ...before, ...changed }))
    saveChoices(changed)
  }
  const value = {
    ...now,
    over,
    shows: choices.shows,
    show: (shows: Choices['shows']) => choose({ shows }),
    toggle: (side: Side) => {
      if (side === 'right' && !isBeside) {
        setOver('right')
        return
      }
      move()
      choose(
        side === 'left'
          ? { isLeftHidden: !choices.isLeftHidden }
          : { isRightOpen: !choices.isRightOpen },
      )
    },
    collapse: (isCollapsed: boolean) => {
      if (!isCollapsed && !now.canOpenLeft) {
        setOver('left')
        return
      }
      move()
      choose({ isLeftCollapsed: isCollapsed })
    },
    closeOver: () => setOver(undefined),
    resize: (side: Side, wide: number, isDone: boolean) => {
      const changed =
        side === 'left' ? { leftWidth: wide } : { rightWidth: wide }
      setChoices((before) => ({ ...before, ...changed }))
      if (isDone) saveChoices(changed)
    },
  }
  return <SidebarsContext value={value}>{children}</SidebarsContext>
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Only opening and closing moves: a drag or another page is there at once. */
function move() {
  const { dataset } = document.documentElement
  dataset.sidebarsMove = ''
  clearTimeout(timer)
  timer = setTimeout(() => delete dataset.sidebarsMove, MOVES + 50)
}
