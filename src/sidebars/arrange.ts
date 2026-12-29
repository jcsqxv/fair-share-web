import type { Choices } from './choices'

/** Widths in pixels. */
export const limits = {
  left: { least: 220, usual: 270, most: 400 },
  right: { least: 300, usual: 360, most: 560 },
}
export const COLLAPSED = 72
/** What the page keeps, whatever is beside it. */
const PAGE = 720

export type Side = keyof typeof limits

type Space = {
  /** The window's. */
  width: number
  /** False on a phone, and on pages that have none. */
  hasSidebars: boolean
  /** Whether they fit beside the page, rather than over it. */
  isBeside: boolean
  isInGroup: boolean
}

export type Arrangement = {
  /** Beside the page. "none" when there is no button for it either. */
  left: 'none' | 'hidden' | 'collapsed' | 'open'
  right: 'none' | 'hidden' | 'open'
  /** While they are open. */
  leftWidth: number
  rightWidth: number
  /** How wide each can be made now. */
  leftMost: number
  rightMost: number
  /** Without it, expanding the left one puts it over the page. */
  canOpenLeft: boolean
}

const between = (least: number, value: number, most: number) =>
  Math.max(least, Math.min(value, most))

/**
 * What shows beside the page. index.html works out the same before the app is
 * there, so change both.
 */
export function arrange(choices: Choices, space: Space): Arrangement {
  const { width, hasSidebars, isBeside, isInGroup } = space
  const { left, right } = limits
  const isHidden = choices.isLeftHidden

  const rightMost = between(
    right.least,
    width - PAGE - (isHidden ? 0 : COLLAPSED),
    right.most,
  )
  const rightWidth = between(right.least, choices.rightWidth, rightMost)
  const isRightOpen = isBeside && isInGroup && choices.isRightOpen
  const room = width - PAGE - (isRightOpen ? rightWidth : 0)
  // Beside the right one, it keeps the width it was given or collapses.
  const canOpenLeft =
    isBeside && room >= (isRightOpen ? choices.leftWidth : left.least)
  const leftMost = between(left.least, room, left.most)

  const widths = {
    leftWidth: between(left.least, choices.leftWidth, leftMost),
    rightWidth,
    leftMost,
    rightMost,
    canOpenLeft,
  }
  if (!hasSidebars) return { left: 'none', right: 'none', ...widths }
  return {
    left: isHidden
      ? 'hidden'
      : choices.isLeftCollapsed || !canOpenLeft
        ? 'collapsed'
        : 'open',
    right: isInGroup ? (isRightOpen ? 'open' : 'hidden') : 'none',
    ...widths,
  }
}
